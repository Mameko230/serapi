# PyQt6 / 1.x 代码归档记录

- 归档日期：2026-12-01
- 状态：**已完成归档并从 main 移除**
- 归档分支：`archive/1.x-pyqt` 已于 2026-12-13 删除，不再作为恢复入口。
- 保留标识：
  - tag `archive-1.x-pyqt-2026-12-01`
  - 历史 `v2.0.0` tag
- 从 main 移除：`app/`（PyQt6 UI）、根 `Serapi.spec`（旧 PyInstaller）、`installer/Serapi.iss`、PyQt6 依赖、PyQt6 专用测试和旧探针脚本。
- 迁移到当前主线：
  - `app/i18n.py` → `serapi_shared/i18n.py`
  - `app/qa_rules.json` → `serapi_shared/qa_rules.json`（sidecar 与 PyInstaller data 同步）
  - `app/rowref.py` → `serapi_shared/rowref.py`
- 历史代码查阅：`git checkout archive-1.x-pyqt-2026-12-01`。该命令只用于查阅历史，不得在旧代码上继续开发。
- 历史文档见 `docs/archive/1.x-pyqt/`；当前开发入口以 `docs/README.md` 为准。
