# Serapi 2.3.3（预发布 / Prerelease）

Windows x64 **预发布**。channel=`prerelease`，不会自动更新现有稳定版用户。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- 修复 R2 行编辑后的写回判定、Engine 网页端实时行刷新，以及长文档 TM/TB 请求的行关联。
- 切行草稿、确认 watchdog、状态投影、详情请求和文档 fallback 统一按行会话隔离，降低旧响应覆盖新编辑的风险。
- 连续输入不再默认重复请求 TM/TB；术语新增、编辑和快速新增只失效当前行缓存，不再重建整个工作区。
- F9、TM 整句/片段、复制和换行拆分共用 Tag 原生身份与单一写回计划，重复同形 Tag 按原文 occurrence 对应。
- 项目可显式定义 `<br>` 等换行 Tag；混合换行按视觉顺序写回，额外 Enter 使用当前项目最后定义的换行模板。
- Tag 样式规则改为局部 pill 投影，保留 DOM、原生编号、注册表引用和光标，不再为纯样式变更整树重渲染。
- 弱行列表、后台刷新或详情快照不再降级已取得的 Tag 原生编号；证据不足时 F9 零插入并保留草稿。

## 重点变化

### 编辑会话与状态

- 自动保存使用输入时的草稿快照；普通切行与切文档取消旧 timer，避免旧草稿写入新行。
- 确认 watchdog 改为只读验证，不在后台自动二次确认；未收敛、文本变化或读取失败时保留现场。
- save/confirm pending 期间，旧后台响应不得覆盖权威操作结果；A→B→A 会重新读取详情并隔离旧请求。
- 文档 fallback 复用同一次明确 rows；TM/TB 请求、缓存、错误与结束状态按显式 rowId 分槽。

### Tag 与写回

- canonical token 同时持有语义身份和原生 `nativeRef`；workspace 形成唯一写回计划，bridge 消费并逐项验真，不再二次猜配。
- F9 选择第一个尚未使用的原文 occurrence；明确复制允许额外副本，原文没有或来源不明的 Tag 继续拒绝写回。
- 原始换行保留原生 token；`<br>`、`mq:ch` 等按视觉顺序恢复 output/NumID 和完整属性。
- 同语义弱快照保留强原生身份，真实源内容变化仍接受新快照，不复用旧编号。

## 已知限制

- 本版是 **prerelease，不是 latest**。P0 写回、确认、状态、Tag、权限和持久化真机矩阵仍有未覆盖项。
- E247/E249–E263 仍需在 2.3.3 Setup 安装包上复测；E264–E274 已记录的结果均为 dev 真机或注入场景，不代表 Setup 复核完成。
- E265 的真实 R2 watchdog、E270 的实际 AR 插入、E271 的术语删除与测试条目清理仍未闭环。
- E272 的不同 output/NumID 同形组合、E273 的其他规则操作，以及 E274 的 direct:true 和确认状态收敛仍待真机。
- direct:true、真实长文档持久化、真实权限/失败路径及完整 P0 矩阵未覆盖；`p0_latest_ready=false`。
- 完整 N1–N24 真机冒烟未重跑；未覆盖项以 `docs/SMOKE_RESULTS.md` 为准。
- Windows Setup-only；macOS 暂停。

## 验证

```text
python tests/run_all.py --full  -> 135/135 passed
Electron contracts              -> 11/11 passed
python scripts/check_arch.py    -> PASS
app.js                          -> 7,764 行
release_channel.py              -> prerelease / make_latest=false
```

E264–E270 已按 `docs/SMOKE_RESULTS.md` 完成记录的 dev 真机验证；E271–E274 为部分通过，限制见上节。测试段正文与 Tag 已恢复，记录只含脱敏计数、编号次序、摘要和布尔结果。

## 安装包

- Windows Setup：`Serapi-Setup-2.3.3.exe`。
- 由 tag `v2.3.3` 的 Windows workflow 构建并上传；size/SHA256 以 Release body 的 `installer:` 行和 CI artifact 为准。
- Release：<https://github.com/Mameko230/serapi/releases/tag/v2.3.3>（prerelease）。

## 数据流向

- 不新增遥测、第三方 API、自动上传或网络目的地。
- 项目段数据仅沿既有本机 memoQ 读写链路处理；草稿与规则仍使用既有本地持久化，不变更 schema。
- 日志与发布证据不新增正文、真实 URL、GUID、项目名、账号或注释。
