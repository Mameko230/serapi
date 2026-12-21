# 跨行选择 B · 行高同步预览

状态：**路线 B 已接入 dev 分支，待真机冒烟**（2026-12-04，分支 `feat/cross-line-selection-b`；不并入 main）。

## 预览

- [结构预览 HTML](cross-line-b-preview.html)
- [结构预览 PNG](cross-line-b-preview.png)
- [可运行原型 HTML](b-prototype.html)
- [原型选区截图](b-prototype-selected.png)

## 原型结构

```text
原文列：只读 source line blocks
行号列：只读
译文列：一个 contenteditable
  └─ target line block（data-line=0,1,2...）
```

## 行高同步

- 按行索引配对 `source-line[i]` / `target-line[i]`；
- 行高取两侧实际内容高度的较大值；
- 内容顶部对齐，剩余空间留白，不拉伸文字；
- 行号、分隔线和两侧 block 共用同一行高；
- target 行增减时重新计算索引。

原型结果：

```text
rows: 1=88 / 2=135 / 3=40
source / target / line-number 每行高度完全一致
```

## 原型验证

1. `target` 是单个 contenteditable；
2. 程序化跨 3 行选择成功，`Range.getClientRects()` 返回 8 个矩形；
3. 选区包含 Tag 时，复制 token 能拿到 Tag JSON；
4. 删除后保留 3 个 target line block，Tag 被整颗移除；
5. 删除后重新同步行高，source/target 仍然一致。

关键发现：

```text
原生 Range.deleteContents() 跨 line block 删除时，
会把中间的 target line block 整个移除。
```

所以真实实现不能依赖原生 delete 保结构，必须做 **line-preserving delete**：保留 `data-line` 行块，只清除选区内容；原型已经用这种方式验证通过。

## dev 接入状态

已接入当前分支的 workspace 编辑器：

- target 列一个 contenteditable；
- source rows / line numbers 保持只读网格；
- target line blocks 按 source row 高度同步；
- 跨 target line 选择、删除（保 line block）、箭头跨行已接；
- 跨行删除支持 Ctrl+Z 一步撤销（恢复 targets 文本、runs 和 Tag）；
- source 行只由 source run 生成，target 增加行不会在原文侧制造空行；
- target 行号由 target line block 数量独立生成，换行 Tag 增加 target 行时显示 03、04…，不再停在 source 行数；
- QA 定位对 source row 或 target-only line 都能落点；
- 写回前把 DOM 里的扁平 source Tag 补全成 canonical source symbol，避免写成裸 `.rxt`；
- F9 直接在当前 target line 的 Range 插入，不再依赖 execCommand 的边界行为；
- 跨段边界仍走 `adjacentVisibleSegment`。

已知未完成：

- 富文本 copy/paste 的 Tag canonicalization 尚未接；
- 真实 memoQ 的鼠标拖选、滚动、F9/Enter/Backspace 仍需冒烟；
- 不进入 `main`，不随正式版发布。

## 待验证

- 真实 memoQ 长段落、折行、空行；
- 行高同步是否引入滚动抖动；
- F9 拆行、行首 Backspace 合并；
- Tag 原子性与复制/粘贴；
- 鼠标拖选（原型用程序化 Range 验证，鼠标路径还需真机）。
