# Engine 原生 autosave 探索记录

状态：**已探索，暂缓实现**（记录于 2026-12-01，2.0.6 发布前）。

## 已确认的事实

在真实 Engine 文档上执行一次 `writeSegment`，只做只读请求监听、不确认，等待约 5 秒：

```text
t≈0      PUT /rows/<id>  {side:"target", symbols:8}
t≈5.07s  PUT /rows/<id>  {side:"target", symbols:8, trackChanges:...}
```

第二次 PUT 是 memoQ Engine 自己的 autosave：

- 同一个 rowId；
- 相同 target symbols；
- 多出 `trackChanges` 字段；
- 约 5 秒后触发。

直接调用栈落在原生 Editor 的保存 mutation 上，没有发现公开的
`SaveCoordinator` / `disableAutoSave` 之类的 `window` 入口。

## 当前处理

`armConfirmWatchdog` 仍是**补救**：

1. 确认成功后短周期复核服务端状态；
2. 若 autosave 把行改回 edited，且目标内容未变，用同一 rowId 再确认；
3. 用户有真实编辑时停止，不覆盖新译文；
4. `rowStatuses` 传参必须是单元素数组，避免深层 rowId 被按字符拆开。

watchdog 不是关闭 autosave，只是收敛状态。

## 可选方案（未实施）

### A. 只拦截自己的 autosave echo

按以下条件拦截：

- 同 rowId；
- 相同 target symbols；
- 请求带 `trackChanges`；
- 在本次 Serapi 写回/确认后的短时间窗内。

优点：不影响 Engine 正常用户编辑。
风险：必须准确区分真实用户编辑；合成成功响应可能影响原生保存状态机。

### B. 不 dispatch 到 ProseMirror

写入走 HTTP 后不更新 Engine View，可能避免进入 dirty 状态；但 Engine View 会保留旧内容，
后续 readSegment/切行需要额外刷新。需要确认原生 dirty 判定后再评估。

### C. 拦截所有 rows PUT

不采用。会挡住真实编辑、确认和保存，P0 风险过高。

### D. 继续 watchdog

当前方案。安全，但会多一次确认请求，状态可能短暂抖动。

## 结论

暂时**不掐 autosave**，保留 watchdog；2.0.6 不实现方案 A/B。后续如果继续：

1. 先做 request-body 级别的只读 trace，确认原生 autosave 与真实保存的稳定差异；
2. 再做方案 A 的可回滚原型；
3. 验证通过前不移除 watchdog。
