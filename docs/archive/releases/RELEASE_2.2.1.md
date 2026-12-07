# Serapi 2.2.1

Windows x64 正式 Release。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- Tag 在编辑器和 TM 详情中改为 F3-B 中性标记，按需配对高亮，闭合名称完整保留；
- TM / 语词检索支持 token 选区插入，原文没有的 Tag 跳过，跨行按当前译文选区拆行；
- 项目 Tag 表映射后颜色/样式直接在编辑器生效，`\n` 换行 Tag 按真实行边界处理；
- 个人词库导入只接受 Serapi JSON，XLSX/ZIP/CSV 给出格式提示；
- QA 面板标明“当前句段”，增加返回 memoQ 批量 QA 的入口；
- 写回前检查 Tag 元数据，写回/确认失败分阶段提示并保留草稿；
- F9 从新版 WebTrans 行快照补回缺失正则标签；
- 更新检查的 API 回退支持 ETag / If-None-Match，304 复用缓存。

## 分发与词典

Windows 只发布 Setup，不提供 portable。Setup 不捆绑 StarDict 词典；需要词典时放到：

```text
%USERPROFILE%\.serapi\dictionaries\<词典名>\<词典名>.ifo
```

个人数据仍在本机 `~/.serapi/`。

## 验证

- 全量离线：62/62 passed
- Electron contracts：10/10 passed
- `test_release_ready.py`：PASS
- `test_release_workflow.py`：PASS
- dev 合成冒烟：Tag 展示/映射/`\n` 换行、token 选区、非 JSON 导入提示、QA 入口、缺 attrs 写回预检
- 真机待验：E164、E166、E167、E168；本 patch 未覆盖全部 N1–N29

## 安装包

- Windows Setup：`Serapi-Setup-2.2.1.exe`（`130,779,577 bytes`，SHA256 `76C24764D1D021F30038424F16D42C2F1B7FCD76EFF644E1C16FF24789F5B904`）

以上为 tag `v2.2.1` 触发的 Windows workflow 最终产物。
