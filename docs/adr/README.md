# Architecture Decision Records

只记录跨模块、公共模型、IPC、存储迁移、写回语义、兼容层退役等决定。

## 状态

```text
proposed     提议中，尚未批准
accepted     已采纳，当前代码按此执行
deprecated   不再推荐，但仍有兼容代码
superseded   被更新的 ADR 取代
```

每个 ADR 必须写 `Owner`、`Date`、`Status`、`Guards`。  
新 ADR 从 `template.md` 复制；C 类改动先写 `proposed`，批准后改 `accepted`。

## 索引

| ADR | 主题 | 状态 |
|---|---|---|
| 0001 | Canonical Tag 与 DOM registry | accepted |
| 0002 | Workspace store 与 generation gate | accepted |
| 0003 | 退役旧编辑器适配 | accepted |
| 0004 | 持久化 schema 版本化 | accepted |
| 0005 | Bridge 单 bundle 到 ESM | accepted |
| 0006 | R2/确认 watchdog 不覆盖新编辑 | superseded by 0009 |
| 0007 | Release channel 与 P0 真机证据绑定 | accepted |
| 0008 | Remote row revision 与单一同步 writer | superseded by 0009 |
| 0009 | 行会话、自动保存、确认与状态权威共识 | accepted |
| 0010 | Tag 原生实例身份、单一写回计划与显示投影 | accepted |
| 0011 | 切段离开时自动写回 memoQ（对齐 memoQ 默认保存行为） | superseded by 0015 |
| 0012 | app.js 拆分第五批——虚拟行/远端补丁/刷新/状态同步/选段 | accepted |
| 0013 | 工作区单一干净文本行投影（换行 Tag 行结构 / 全文基线） | accepted |
| 0014 | 文档切换事务与旧选择隔离 | accepted |
| 0015 | 切段仅保留本地草稿，不自动写回 memoQ（E298） | accepted |
| 0016 | Inline assist 层与临时建议状态 | accepted |
| 0017 | Inline assist v2 的上下文句级续写与 TM 精确候选 | accepted |
| 0018 | Inline assist V3-lite：同文档句级对齐、字面相似与替换式续写 | accepted |
| 0019 | 保存后拒绝的事务边界与确认 watchdog 生命周期 | accepted |
| 0020 | Confirm 事务的 pending 草稿保留与终态失败回滚 | accepted |
| 0021 | Canonical 文档身份、单一代次与草稿键迁移 | accepted |
| 0022 | Opaque rowId 身份与适配器边界 | accepted |
| 0023 | Bridge 注入 ready 握手、失败诊断与有界重试 | accepted |
| 0024 | Version/schema 契约与真实 capabilities | accepted |
| 0025 | memoQ DOM/ProseMirror/React 适配器隔离（A-03） | accepted |
| 0026 | Workspace chrome layout 模块边界（retro-ADR） | accepted |
| 0027 | Dictionary view 模块边界（retro-ADR） | accepted |
| 0028 | 确认写回单通道与确认后静默核验（A+C） | accepted |
| 0029 | Windows 默认跟随 Electron GPU 合成与显式软件回退（E382） | accepted |
| 0030 | 确认核验提速、待核验徽标与剪切接入剪贴板协议（E383/E384） | accepted |
| 0031 | Release notes 由 evidence 生成 | accepted |
| 0032 | 单一语义路径与结构性不变式（历史 bug 复盘） | accepted |
| 0033 | 本地数据最小化、隐私默认值与诊断边界（P2-01…P2-11） | accepted |
| 0034 | 确认 watchdog 终态与保存快照结算保护 | accepted |

> 部分早期 ADR 与本次补齐的 0026（#307 chrome-layout）、0027（#314 dictionary-view）为追溯记录（retro-ADR），用于固定已经落地但此前只存在于 commit/roadmap 的决定；模块边界审计见 2026-12-23 release 记录。
