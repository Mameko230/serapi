# 更新记录

> 这个文件只保留正式 Release 摘要；历史版本见 [`docs/archive/changelog/CHANGELOG_2026-12-08.md`](docs/archive/changelog/CHANGELOG_2026-12-08.md)。
> 未发版变更写 [`docs/UNRELEASED.md`](docs/UNRELEASED.md)。

## 2.3.5（2026-12-15，latest）

- 修复含换行 Tag（mq:ch）的段写回必失败「原文没有可复用的换行 Tag，已拒绝写回」：无模板时换行由桥接按原文 symbol 有序恢复，br + mqch 混合文档写回 Tag 数量与种类保持一致。
- 修复草稿卡死（恢复后被刷回、假冲突、Ctrl+Enter 提示确认状态未收敛）。
- 修复 IME 输入期间远端刷新导致光标跳行尾、合成文字被销毁。
- 修复确认后段状态 confirmed→reviewer2→edited 抖动。
- 修复 TM/TB 命中面板虚假空态与滚动时高频闪烁。
- 修复编辑器滚动：Enter 后滚动条跟随当前编辑行、删字不再上蹿、合并行不打回顶部。
- 写回成功即本地权威，memoQ 晚到的旧副本不再顶掉已确认内容。
- dev 实例默认双实例（独立配置目录 Serapi-dev，与安装版并存）。
- 修复弱编号同名换行 Tag 多匹配时写回被拒「无法唯一对应原文 occurrence」（#157）。
- 修复引擎整快照刷新把非活动行未保存编辑抹掉（切走再回丢字，#158）。
- 修复草稿保存指示不诚实（保存发生/被拒都不更新提示，#159）。
- 修复 IME 转换中切走丢字（focusout 捕获收编 + 根失焦门，#160/#161/#163）。
- 修复行首退格删换行后光标落行尾、连续删换行要手动移光标，及第二次退格不合并（E290 focusout 回归一并修复，#166）。
- 修复跨行选中删除只删内容留行壳、换行 Tag 从行结构再生；全选删除不再走单独特判（#166）。

## 2.3.4（2026-12-15，prerelease）

- Tag 规则体系重构：规则分全局/项目两层并按具体身份匹配，未配置 Tag 按 memoQ 原样显示；点原文 Tag 配规则更省心，换行等分类只显示相关字段。
- 写回对齐 memoQ 语义：译文 Tag 数量与原文不符只警告不阻塞；F9 不再误报「原生编号尚未载入」。
- 修复 Enter 换行在真实输入路径残留 `<br>`、光标漂移与写回 nodeType 失败。
- 修复 emoji 等非 BMP 字符导致整段写回 400；Ctrl+A 全选删除现在真正清空整段，Ctrl+Z 可恢复。
- 更新弹窗启动安装后不再被迟到的下载进度覆盖。
- 本版为 prerelease；direct:true、Setup 复核及完整 P0 真机矩阵仍有未覆盖项。

## 2.3.3（2026-12-14，prerelease）

- 修复 R2 行写回、Engine 网页端实时刷新与长文档 TM/TB 行关联。
- 草稿快照、确认 watchdog、状态 pending、切行详情与文档 fallback 按行会话隔离，旧响应不得污染新编辑。
- 连续输入不默认刷新 TM/TB；术语修改只失效当前行缓存，保留其他行结果。
- F9、TM、复制与换行拆分统一 Tag 原生 occurrence 和单一写回计划；项目换行按视觉顺序写回。
- Tag 样式改为局部 pill 投影；弱快照不再降级强原生身份，弱证据下 F9 零插入并保留草稿。
- 本版为 prerelease；direct:true、长文档持久化、真实权限/失败路径、Setup 复核及完整 P0 真机矩阵仍有未覆盖项。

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
