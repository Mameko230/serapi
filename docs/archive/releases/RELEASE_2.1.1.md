# Serapi 2.1.1

Windows x64 正式 Release。macOS 暂停，不包含 macOS 包。

## 更新摘要

- 术语新增/编辑后 TM/TB 立即刷新，不再显示或插入旧命中；
- 编辑术语浮窗显示真实术语库名称；
- 跳转段号在长文档中可正确落位并居中；
- 关闭筛选后左栏自动回到编辑器当前行；
- TBTM 栏术语库名称跟随界面字体设置。

## 重点变化

### 术语

- 编辑术语浮窗的术语库下拉改用真实库名；
- 术语新增/编辑/删除/快捷添加后同时失效：
  - 前端 hits cache；
  - Engine raw hits cache（新增 `invalidateHits`）；
- 刷新期间清空旧命中，避免插入旧版本；
- 切换段时先清 raw cache 再请求，不再等待 60 秒缓存。

### 跳转与筛选

- 统一 `jumpSelectTarget()`；
- 虚拟行先加载块，再选择、居中；
- 关闭筛选后按当前编辑器行重新定位左栏，不再恢复旧像素位置。

### 字体规范

- TBTM 栏库名使用 `--font-ui`；
- 项目规范新增：UI 字体禁止硬编码，必须使用字体变量。

### 开发守卫

- `test_hits_prefetch.js` 覆盖 raw hits invalidation；
- `test_filter_runtime.js` 覆盖关闭筛选后的当前行定位；
- `workspace-contract` 覆盖库名、字体 token、跳转与刷新逻辑。

## 验证

- 全量离线：59/59 passed
- Electron contracts：10/10 passed
- 长文档测试：添加测试术语后浮窗关闭约 372ms，切换下一段 TM/TB 约 391ms；跳转 1600 段约 42ms
- 真机/冒烟记录：`docs/SMOKE_RESULTS.md`

## 安装包

- Windows portable：`Serapi.2.1.1.exe`（150,443,811 bytes，SHA256 `534DA4BD909B5652D2D0FD704D9379B1E0F633E18CFFDA4F292AEB8E8773F2BA`）
- Windows installer：`Serapi-Setup-2.1.1.exe`（194,879,630 bytes，SHA256 `3A8DB4852315003C8AC0432635B29AB7A5403864CBA1D1861B4489C5C91C3BE3`）

以上为 tag `v2.1.1` 触发的 Windows workflow 最终产物。
