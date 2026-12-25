> 历史对齐记录：PyQt6 / 1.x 已退役，本文只用于追溯迁移过程，不是当前架构依据。

# Electron 功能对齐清单（PyQt6 → Electron）

目标：功能结果和关键交互与 PyQt6 版一致；不要求 UI 布局相同。
三分区布局保持不改；浮层按 Electron 风格实现。

## 已完成并离线验证

| 功能 | 状态 | 证据 |
|---|---|---|
| 双 WebView、bridge、sidecar、欢迎/账号 | 完成 | 打包运行、契约测试 |
| 真实文档读取、段列表、自动切回工作区 | 完成 | 真机 5 段；bridge/listRows |
| 当前段、译文、上下文、TM/TB、段信息 | 完成 | 真机读取与选择 |
| 确认状态不抖动 | 完成 | 真机 1s 已确认 → 5s/10s R1 稳定 |
| 真实保存/确认/回读 | 完成 | 真机测试段往返 |
| Tag 胶囊与换行可视化 | 完成并真机验证 | 第 4 段 2 行；长显 `#1 + 显示值`，短显 `#1`；mq:ch 作为行边界 |
| Tag 胶囊渲染 | 完成 | 真机第 4/5 段：源 7、目标 3 |
| Tag 保留写回 | 完成 | 真机第 4 段保存后仍 3 个胶囊 |
| F9 缺失 Tag 插入 | 完成并真机验证 | 第 5 段源 4 / 目标 0，插入后目标胶囊 +1、token +1 |

| 命中双击 / Ctrl+1…9 | 完成 | 真机 Ctrl+1 插入 TM |
| Ctrl+K 语词检索浮层 | 完成 | 真机 2 条结果 |
| Ctrl+D 查词 / Ctrl+G 跳段 / Ctrl+H 查找替换 | 完成 | 实现 + 契约 |
| 本地草稿切段/重载恢复 | 完成 | fixture 重载恢复；真实待复核 |
| 个人词库捕获 | 完成并真机验证 | 保存后本地可检索；sidecar 写入被 ACL 拒绝，使用工作区本地库 |
| 设置：5 主题、4 编辑器配色、Tag 短/长、QA 规则开关 | 完成 | 配置读写 + 真机 |
| Tag 规则编辑器（换行/占位/隐藏/标色/样式） | 完成 | 真机规则生效：胶囊与后续文本着色 |
| 行状态不抖动 | 完成并真机复验 | 序列 `edited → confirmed → reviewer1`，无回退 |
| 草稿漂移保护 | 完成并真机验证 | 服务器版本较新时不覆盖，提示冲突 |
| 行状态实时更新 | 完成并真机验证 | Engine 侧确认后 workspace 自动 `edited → reviewer1` |
| SSO / OAuth 弹窗 | 完成并本地验证 | 同站链接留在 Engine；跨站窗口用共享 profile 的沙箱子窗口，关闭后回 Engine |
| Cookie 持久化 | 完成并本地验证 | 退出/重启后测试 cookie 恢复；受 ACL 限制时写入 exe 目录的 `serapi-cookies.json` |
| 关闭到托盘 | 完成并本地验证 | WM_CLOSE 后进程存活、窗口隐藏，tray 保留 |
| 单实例/第二实例 | 完成并本地验证 | 命名管道选举：隐藏后启动第二个 → 第一个恢复可见，第二个退出，仅一个进程树 |
| Cookie 免登录 | 用户真机确认 | 真实登录后重启免登录 |

## 2.0.4 行模型与界面

| 功能 | 状态 | 证据 |
|---|---|---|
| 完整段号骨架 + 100 段分块缓存 | 完成 | `tests/test_rows_scan.js`、workspace contract、SMOKE E100 |
| 滚动不改变焦点行 | 完成 | workspace contract、SMOKE E103 |
| 列表/编辑器统一 ready/skeleton | 完成 | workspace contract、SMOKE E102 |
| 段信息全部 preview 文件 + 空值不继承 | 完成 | `tests/test_preview_context.js`、SMOKE E79/E94 |
| TM/TB rowId 预取 | 完成 | `tests/test_hits_prefetch.js`、SMOKE E101 |
| 相似句高精度抽屉 + 显式全文扫描 | 完成 | `tests/test_similar_patterns.js`、SMOKE E98 |
| 文字对比度三档 / QA 固定右栏 | 完成 | workspace contract、SMOKE E97/E98 |
| i18n 骨架（三命名空间、错误码、语法门禁） | 完成 | `tests/test_i18n.py`、i18n/error-codes/syntax contracts |
| Windows Setup-only 正式 Release 规则 | 完成 | `tests/test_release_workflow.py`、`docs/RELEASE_WINDOWS_PRERELEASE.md` |

## 未完成

| 功能 | 说明 |
|---|---|
| Tag 规则图形编辑器 | PyQt 的 `tagruleeditor` 尚未移植；当前胶囊按名称启发式着色 |
| 完整个人资产面板 | 完成 | 列表/搜索/详情/删除/新增；只存本机 |
| 项目/文件/语言真实头部 | 完成（实现） | `pageMeta` 从 Engine 标题/DOM 提取；待真机验收 |
| 更新检查 | 完成 | GitHub latest release 对比；tray 与更多菜单入口 |
| NSIS 安装器 | 完成（本机可构建，未签名） | `dist/Serapi Setup 2.0.0.exe` |
| SignPath 代码签名 | 接入文档与公开政策完成，外部申请/审批待办，仍未签名 | [SIGNING_SIGNPATH.md](../release/SIGNING_SIGNPATH.md)、[CODE_SIGNING_POLICY.md](../release/CODE_SIGNING_POLICY.md) |

| 最终 F9/本地词库 | 已通过 |

| 真实 SSO 登录 | 本地 stub 通过；真实 OAuth 页面仍需真机 |
| 托盘、关闭到托盘、第二实例 | 代码已有，真实交互未验证 |
| Cookie 持久化 | 本机 `Network/Cookies` 不落盘，重启需重新登录 |



## 真机验证边界（脱敏）

- 只使用允许的测试服务器/测试文档。
- 不记录 URL、项目/文档 GUID、项目名、正文。
- Tag/写入测试后已恢复原文；测试文档状态变化属于可丢弃测试段。
