# Serapi 2.0.2

## 更新内容

### 状态同步与写回

- 左栏状态改为 Engine 事件驱动：状态单元格变化只刷新变化的行，不再每 3 秒全量拉取长文档；
- Engine 已编辑、metaOnly 缺行或缓存冲突时，强制刷新单行并以 Engine 行快照收敛；
- 已确认/已审校行只有在本机真实编辑并成功写回后才允许降级，修复长文档确认后又变“已编辑”；
- Ctrl+S 无真实编辑不再发 PUT；Ctrl+Enter 不再因为空的服务端基线而先写一次再确认；
- Ctrl+Enter 自动跳段后立即输入时，异步详情/快照只合并元数据，不覆盖正在编辑的正文，不抢光标。

### TM 与 Tag

- TM 命中保留 `tgtTokens/tagDefs`，列表和详情显示 `Tag ×N`、`换行 ×M`；
- 插入时按当前原文映射同名/同属性 Tag，换行 Tag 复用原文；无法映射时取消并提示，不再静默丢 Tag。

### 界面

- 底部进度接入 memoQ 原生 `rows/meta` 与 `translation/info` 的字符/词统计，不再用“已加载行数”冒充总字数；
- 编辑区顶部可实时修改每行/整段/最多行数，每行显示 `当前/上限`，超限即时标记；全角 1 / 半角 0.5，Tag 不计；
- 标点显形（弱/强/关）与空格蓝点；悬浮显示码点并可转换；
- 账号页支持服务器名称/ID、保存选择、删除历史；Excel 说话人列支持向下继承并明确标记为继承；
- Windows 标题栏按主题使用高对比按钮，主题切换立即重绘 caption；
- 可选性能模式关闭背景/毛玻璃，供低配环境使用。

### 平台与发布

- macOS 使用真实平台 UA，自签/内网 CA 服务器可通过 `trusted_origins` 精确放行；
- session cookie 提升为持久，登录后可跨重启；
- macOS 状态栏使用 template image；发布流水线补充 macOS arm64/x64 产物；
- Windows 继续提供 portable 与 NSIS 安装包。

## 已知限制

- 精确字符进度需要 memoQ 个人设置把统计单位切到字符；当前服务端仍返回词时，界面会如实显示词并给出总字符数。
- macOS 产物未签名（无 Developer ID）；Gatekeeper 需手动放行。
- TM 带 Tag 插入以当前原文 Tag 映射为准；当前原文没有对应 Tag 时取消插入。

## 贡献者

感谢 Mameko230、Guan Wei 以及所有参与测试和反馈的译者。

## 本地构建校验

- portable：`Serapi 2.0.2.exe`，118,576,756 bytes，SHA256 `04CAD833BB68EF26488650C1E2E2F17AE5674D9FAAEF954D9CA5BD7D44002610`
- installer：`Serapi-Setup-2.0.2.exe`，162,938,081 bytes，SHA256 `76A52B09CFDF4700D17D3BE4C4570333CD8A2B32AC3ED8C581373E7AC2854ADD`
- 离线全量：92/92 passed；Electron contracts 7/7 passed。
