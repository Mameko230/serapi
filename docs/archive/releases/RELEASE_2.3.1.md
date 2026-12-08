# Serapi 2.3.1

Windows x64 正式 Release。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- 修复 2.3.0 安装版连接 memoQ 后不打开工作区的问题：主进程 `did-finish-load` 早于 `noteEngineNavigation` 初始化时抛出 TDZ ReferenceError，导致 `engine-route` / `engine-document-opened` 没有发出。
- 优化自动进入工作区的等待：文档打开刷新遇到 in-flight/跳转时 120ms 重试，不再被丢弃到下一次 3s 轮询；首页等待期 750ms 探测，document-opened 刷新提前到 60ms。
- 不改写回、确认、权限、canonical Tag、IPC 或存储语义。

## 验证

```text
python tests/run_all.py --full  -> 119/119 passed
Electron contracts              -> 11/11 passed
python scripts/check_arch.py    -> PASS
app.js                          -> 7,996 行（组合根预算）
bridge/bundle.js                -> 38/38 源模块构建
```

## 真机与未覆盖项

- E247：2.3.0 安装版连接 memoQ 后 TDZ 弹窗/工作区打开，已由修复路径覆盖，建议升级后复测。
- E248：自动进入工作区耗时需按 `docs/SMOKE.md` 记录 3 次；本版不承诺具体毫秒数。
- 本轮未重跑完整 N1–N24 真机冒烟；P0 写回/确认、Tag 复制粘贴、真实 IME 标点、慢网确认仍需按既有 SMOKE 条目复测。
- Windows Setup-only；macOS 暂停，不包含 macOS 包。

## 安装包

- Windows Setup：`Serapi-Setup-2.3.1.exe`，由 tag `v2.3.1` 的 Windows workflow 构建。
- 大小与 SHA256 以 Release body 的 `installer:` 行和 CI artifact 为准。
- Release：<https://github.com/Mameko230/serapi/releases/tag/v2.3.1>

## 贡献者

- Mameko230
- Serapi contributors
