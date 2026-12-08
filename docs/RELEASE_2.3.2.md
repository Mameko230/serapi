# Serapi 2.3.2（预发布 / Prerelease）

Windows x64 **预发布**。channel=`prerelease`，不会自动更新现有稳定版用户。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- TM 详情改为「有效原文 / TM 原文内联差异 / TM 译文」三段，差异改用低饱和背景和下划线，深色主题更易读。
- 详情字号新增 13–20px 设置；相似句默认宽抽屉横向布局，候选原文/译文分行显示。
- 修复符号+英文术语（如 `@name`）原文=译文时不自动高亮的问题。
- 修复切段/自动跳段时高亮抖动、TM/TB 栏重复刷新，以及冷启动或频繁切段后一直停在“正在读取记忆与术语”。
- 无命中行的 TM/TB loading 不再等待详情请求，通常可更快结束。
- 文档账本完成 2.3.1 窗口归档；发布通道继续由 P0 evidence 控制。

## 重点变化

### 详情与相似句

- TM 详情：有效原文句段、TM 原文文本、TM 译文文本。
- diff 不再依赖红色文字；新增/删除使用低饱和背景与下划线/删除线。
- TB 术语、定义、例句与 TM 详情正文共用字号设置。
- 相似句默认 600px 宽（窄屏自动回退），候选两行，详情原文/译文上下排列。

### 稳定性

- 跨 text node 的术语高亮（`@` + Latin 文本节点）可正常匹配。
- 选段立即发起 TM/TB 请求，不再等 `readSegment`/normalize。
- 对 invalidate / `tmHitsReq` / poll / normalize 增加超时；Engine API 增加 5s/12s 超时，导航或忙页不再永久 loading。
- 选段清空残留 `hitsLoadingKey`；hits 缓存 key 使用 row key + epoch，避免 provisional/detail 文本长度变化导致重复请求。

### 已知限制

- P0 写回/确认/状态/Tag/权限真机矩阵仍有待复测项；本版是 prerelease，不声明 latest。
- E247/E249–E260 中部分项目只有 dev/人工观察，未在 2.3.2 Setup 安装包上逐项复测。
- 完整 N1–N24 真机冒烟未重跑；未覆盖项见 `docs/SMOKE_RESULTS.md`。
- Windows Setup-only；macOS 暂停。

## 验证

```text
python tests/run_all.py --full  -> 128/128 passed
Electron contracts              -> 11/11 passed
python scripts/check_arch.py    -> PASS
app.js                          -> 7,966 行
```

## 安装包

- Windows Setup：`Serapi-Setup-2.3.2.exe`，`130,784,152` bytes，SHA256 `38E4FD3DF61C6E577CE1A9C128607EA80F9B8EB4F4970B39B7701B9C0CCD319E`。
- 由 tag `v2.3.2` 的 Windows workflow 构建。
- size/SHA256 以 Release body 的 `installer:` 行和 CI artifact 为准。
- Release：<https://github.com/Mameko230/serapi/releases/tag/v2.3.2>（prerelease）

## 数据流向

- 不新增遥测、第三方 API 或自动上传。
- 详情字号写入本地配置；性能诊断仅 `SERAPI_PERF=1` 时记录耗时/计数，不记录原文、URL、GUID。
