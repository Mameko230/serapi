# Serapi 2.0.6

Windows x64 Prerelease。仅构建 Windows；macOS 包不包含在本轮。

## 重点变化

### 状态与确认

- `partiallyEdited` 等原始 memoQ 状态统一归一化，不再显示 `undefined`，按“编辑中”处理；
- 修复 `rowStatuses` 将多位数 rowId 按字符拆开的问题，深层行确认/状态读取可命中自身；
- `refreshRowCacheByRow` 使用 1 基 rowNo；
- pending 状态保护区分 rejected/edited，避免拒绝后被旧刷新翻回；
- watchdog 继续处理原生 autosave 造成的短暂状态回退；autosave 关闭方案暂缓，见 `docs/ENGINE_AUTOSAVE_EXPLORATION.md`。

### 长文档与 Ctrl+Enter

- 段列表窗口化：固定 skeleton 估算高度 + 实际行高测量，只渲染视口附近行，滚动/跳转/过滤继续按真实段号；
- 修复首次 listRows 只返回 100 行、后续 total 晚到时只显示前 100 行的问题；
- Ctrl+Enter 确认后立即切下一段，不再固定等待 1100ms；
- 下一段自动聚焦译文输入框；
- 下一段详情后台预取；有写入时 dev 实测切段/聚焦约 206/285ms。

### 段信息与 QA

- 段信息移除角色、上下文 ID、注释、锁定四行；
- 预览表格保留除原文/翻译外的信息（包括 ID），原文/翻译不进入工作区；
- 段信息滚动条统一项目风格；
- QA 数字规则补充 `match`，输入后按当前编辑器重跑 QA；
- 点击 QA 问题定位对应行，并高亮原文/译文匹配内容。

### 选区、相似句与术语库

- Ctrl+E/Ctrl+Q 双选区与项目术语库记忆；
- 相似句浮窗可拖动/缩放/持久化，不抢编辑器焦点；
- TM/TB 在切行、写回、确认、拒绝、术语变更后失效并后台刷新。

## 验证

- 全量离线：59/59 passed
- Electron contracts：10/10 passed
- 真机验证记录：`docs/SMOKE_RESULTS.md`
- 已知/暂缓：Engine 原生 autosave 关闭方案未实施；全文 10,000 段未专门冒烟；QA/高亮视觉整合见 `docs/HIGHLIGHT_STRATEGY.md`。

## 安装包

- Windows portable：`Serapi.2.0.6.exe`（150,416,744 bytes，SHA256 `121D2AB769CE24E4703A85B20635D6B95113EC7BD42DA6F8A7699A22E25946FB`）
- Windows installer：`Serapi-Setup-2.0.6.exe`（194,868,818 bytes，SHA256 `41D3397C91DC4A83932B3991CD2BA99A83B6D37EEEEE92C5E4951DF356FA3AD1`）

以上为 tag `v2.0.6` 触发的 Windows workflow 最终产物。
