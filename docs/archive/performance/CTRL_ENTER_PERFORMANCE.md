# Ctrl+Enter 前进性能记录

状态：2.0.7 已实施“正文优先 + 环境信息空闲加载”；后续可继续做确认后台化。

## 旧链路

```text
Ctrl+Enter
→ await writeSegment（PUT）
→ await confirmSegment（POST）
→ 固定等待 1100ms
→ selectSegment(下一段)
→ readSegment / normalize
→ renderEditor
→ 用户仍需点击译文框
```

## 2.0.6 改动

- 去掉确认后固定 1100ms；
- 写回/确认请求接受后下一任务立即切段；
- 下一段标记 `_focusOnRender`，编辑器就绪后自动聚焦译文输入框；
- 当前段载入后后台预取下一段详情，缓存 15s；
- 写回/拒绝/文档切换时使详情缓存失效；
- 保留 watchdog 处理原生 autosave 的确认回退；
- 切段先渲染正文并聚焦，标点/术语高亮、右侧 TM/TB、QA、段信息统一进 `scheduleAmbientWork`；
- 环境任务使用 `requestIdleCallback`（超时 200ms），切段时取消旧任务，避免旧行结果串入新行。

## Dev 实测

有写回路径（写入后确认并自动前进）：

```text
write + confirm 返回：约 194ms
切到下一段：约 206ms
下一段获得焦点：约 285ms
```

无写入路径：

```text
切段：约 19ms
获得焦点：约 53ms
```

## 仍可能影响体感

- Engine 原生 autosave 约 5s 后回写同内容，watchdog 需要后台收敛；
- 确认结果本身是异步的，自动前进发生在 confirm 请求被接受后；
- 下一段未预取或跨块时，仍可能有 row 网络延迟；
- 全文状态/过滤刷新可能造成主线程重任务。

## 后续候选

1. 确认后台化 + “确认中”状态，避免任何乐观 confirmed 显示；
2. 用 request 级 trace 区分 write/confirm/advance/focus；
3. 对相邻段做有上限的详情预取，避免跨块抖动。
