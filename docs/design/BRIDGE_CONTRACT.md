# 桥接契约与页面规则包

## 1. 两层契约

| 层 | 文件 | 作用 |
|---|---|---|
| 选择器契约 | `bridge/page_rules.json` | 新旧编辑器的 PAGE 选择器表；`electron/bridge-inject.js` 启动时注入 |
| 结构 fixture | `tests/fixtures/memoq/*_structure.json` | 合成/脱敏的页面结构；验证规则表能命中 |
| 选择器快照 | `tests/fixtures/bridge_selectors.json` | PAGE 表变化必须显式更新 |
| 行为契约 | `tests/test_*.js` | 合成 DOM + mock `__md.api`，离线跑 |

## 2. memoQ 改版时怎么处理

1. 在**自己的测试项目**里确认新结构（不要用客户项目）。
2. 只记录结构：选择器、testid、aria、层级；不要记录正文/项目名/GUID/URL。
3. 更新 `bridge/page_rules.json`。
4. 更新 `tests/fixtures/memoq/*_structure.json`。
5. 跑：

```bash
python tests/run_all.py --only test_bridge_contract.js
python tests/run_all.py --full
```

## 3. 规则包替换

- 规则包是本地 JSON，**不自动从网络下载**。
- 用户可手工替换 `bridge/page_rules.json` 后重启 Serapi。
- 不做无签名远程热更新；如未来做，必须签名 + 回滚 + 用户确认。
- 规则包只含选择器，不含任何项目数据。

## 4. 隐私

- fixture 只能有结构；测试会拒绝 URL、GUID、CJK 正文。
- 不提交真实 HTML 快照；如必须录制，先脱敏并人工复核。

## 5. 版本化 adapter 契约（E334）

- `capabilities()` 仍保留原有 `ok/editor/features/reasons/fingerprint`，新增加法字段 `adapter: { id: "memoq-webtrans-new", schemaVersion: 1, contract: "capabilities-v1", editorVersion }`。
- bridge 的写回（`writeSegment`）与行操作（confirm/reject/lock/split/join）在正式实现里必须看到 `adapter.schemaVersion === 1` 且 `features.writePolicy` truthy；schema 不匹配/探测异常返回 `memoQ adapter schema unsupported` 并 fail-closed，不继续乐观写回。
- 该契约是后续 memoQ 升级的版本边界：新增不兼容 DOM/响应形状需提升 `schemaVersion` 并在同一 PR 更新 workspace 消费与脱敏 fixture；不依赖文件名猜版本或放宽到未知。
- **写回单通道（ADR-0028）**：`writeSegment` 只允许按显式 rowId 走行 API `PUT /rows/{rowId}` 一次；即使目标 view 已挂载，也只读使用（权限 flags、源 `mq:ch` output），禁止对 memoQ 活 ProseMirror dispatch/编辑事务（否则会唤醒原生 autosave，约 5 s 后二次 PUT 把确认打回 edited）。挂载 view 的写后显示刷新只能是只读的：桥接发 `row-view-stale {rowNo,rowId}`，main 仅在下次显示 Engine 时 reload Engine 页；不得用伪造编辑来刷新。

## DOM/React/ProseMirror adapter contract（ADR-0025）

- `bridge/adapter-contract.json` 声明 normalized adapter 方法/版本/私有访问模式；owner 仅 `bridge/adapter_dom.js`。
- 消费模块必须在顶层通过 bridge registry 绑定一次 `__adapterDom`；module-graph.requires 显式声明依赖。
- `test_adapter_contract.js` 校验导出集合与方法契约、每消费者只绑定一次；`test_adapter_boundary.py` 禁止私有 token 出现在 owner 之外并锁定基线。
