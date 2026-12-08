# 更新记录

> 这个文件只保留正式 Release 摘要；历史版本见 [`docs/archive/changelog/CHANGELOG_2026-12-08.md`](docs/archive/changelog/CHANGELOG_2026-12-08.md)。
> 未发版变更写 [`docs/UNRELEASED.md`](docs/UNRELEASED.md)。

## 2.3.2（2026-12-08，prerelease）

- TM 详情改为有效原文/TM 原文内联差异/TM 译文三段；深色 diff 改低饱和背景+下划线。
- 详情字号 13–20px 可设置；相似句默认宽抽屉横向布局。
- 修复符号+英文术语跨节点不自动高亮、切段高亮抖动/TM/TB 重复刷新。
- 修复冷启动/频繁切段后 TM/TB 永久 loading；选段提前发请求，host 调用加超时。
- 文档账本完成 2.3.1 窗口归档；本版为 prerelease，P0 真机矩阵仍有待复测项。

## 2.3.1（2026-12-08）

- 修复 2.3.0 安装版连接 memoQ 后不打开工作区：主进程 `noteEngineNavigation` TDZ ReferenceError。
- 优化文档打开后自动进入工作区：in-flight 刷新 120ms 重试、home-mode 750ms 探测、document-opened 60ms 刷新。
- 119/119 离线测试、11/11 contracts、check_arch PASS；完整 N1–N24 真机冒烟未重跑，未覆盖项见 [`docs/RELEASE_2.3.1.md`](docs/RELEASE_2.3.1.md)。

## 历史

- 2.3.0 及更早：[`CHANGELOG_2026-12-08.md`](docs/archive/changelog/CHANGELOG_2026-12-08.md)
