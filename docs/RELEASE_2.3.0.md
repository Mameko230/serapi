# Serapi 2.3.0

Windows x64 正式 Release。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- workspace/bridge 模块化收尾：bridge 38/38 源模块 ESM + 预构建 bundle；workspace 模块图、owner 表和模块契约守卫落地。
- 更新弹窗按检查结果切换：检查中/已最新/失败/发现新版本只显示各自内容；重开不残留旧摘要、按钮和下载进度。
- 修复 bridge 读取未挂载行时静默返回活动段内容的问题；请求未挂载时返回明确的 `row-not-mounted`。
- 慢网确认保持 pending，避免“确认未生效”和状态跳动；写回/确认失败继续保留草稿并分开提示。
- F9 忽略行尾 caret-helper BR，按可见 Tag 去重；空译文首行退格保留 target 字号/结构。
- Tag canonical schema / data-tag-id registry 统一；写回前补齐 canonical source symbol，已损坏的 `.rxt` 目标按源 Tag 身份修复显示。
- 跨行选择 Tag 显式高亮；删除选区后光标保留在起点。
- 切换文档使用任务/行窗口缓存、bridge-ready 事件、preloaded 透传和两阶段渲染；切换文档更快，旧窗口不覆盖新文档。
- 分界线拖动同步 target overlay；段列表移动时减少高亮二次绘制。
- 锁定行左栏显示锁定标记，target 只读；Tag 复制粘贴保留 `data-tag-id`；IME 标点归一化。
- 设置文案明确为“TM 插入方式”，TB 始终按光标/选区插入。

## 模块化与维护性

- `app.js` 保持 7,996 行组合根预算，只降不升；新增业务逻辑必须进入 owner module。
- `docs/MODULE_GOVERNANCE.md` 定义模块 owner/公开面/状态所有权/改动协议；`docs/MODULE_OWNERSHIP.md` + `docs/module-owners.json` 登记首批 8 个高风险模块。
- `tests/test_module_contract.py` 守卫模块 owner、测试、冒烟编号、文件归属和 app.js 预算。
- `styles.css` 增加模块段标记；`docs/FONT_AUDIT.md` 记录 329 条字体/字号声明，裸 `font-family` 为 0，裸 `font-size` 262 条待后续分批审查。
- 没有把模块化过程中的测试、临时文件或真实业务数据带入发布包。

## 验证

```text
python tests/run_all.py --full  -> 118/118 passed
Electron contracts              -> 11/11 passed
python scripts/check_arch.py    -> PASS
app.js                          -> 7,996 行（组合根预算）
bridge/bundle.js                -> 38/38 源模块构建
```

历史冒烟按 `docs/SMOKE_RESULTS.md` 记录：E84/E98/E99/E100/E103/E104/E105/E146 等通过，E92/E94/E101/E102 为 PARTIAL，多个需要人工/真实写回/旧版环境的条目为 SKIP。SKIP 和 PARTIAL 均未写成 PASS。

## 真机与未覆盖项

本轮是 minor release，但**没有重跑完整 N1–N24 真机冒烟**。已做离线全量、Electron contracts 和部分 test-document 冒烟；以下仍需真机回执：

- P0 写回/确认的真实 server 回读、慢网回执、锁定/跟踪修改路径；
- Tag 复制粘贴与真实 IME 标点；
- 长文档段信息多文件预览、TM/TB 预取时序；
- 更新弹窗在 Windows 打包版上的下载/安装/回退；
- 双客户端远端编辑与确认。

本轮不包含 macOS 包。macOS 恢复发布前不承诺签名/Gatekeeper 行为。

## 安装包

- Windows Setup：`Serapi-Setup-2.3.0.exe`，由 tag `v2.3.0` 的 Windows workflow 构建。
- 大小与 SHA256 以 Release body 的 `installer:` 行和 CI artifact 为准。
- Release：<https://github.com/Mameko230/serapi/releases/tag/v2.3.0>
