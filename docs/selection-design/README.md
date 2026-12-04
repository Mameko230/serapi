# 跨行选择 B · 行高同步预览

状态：**路线 B 预览，未实现**（2026-12-04，分支 `feat/cross-line-selection-b`）。

- [HTML 预览](cross-line-b-preview.html)
- [PNG 预览](cross-line-b-preview.png)

## 结构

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

## 选择行为

- 译文只有一个编辑宿主，跨目标行选择是原生行为；
- Tag 是原子节点，删除时整颗移除；
- 复制保留换行与 Tag token；
- 原文只读，不进入 contenteditable，不参与删除/粘贴。

## 待验证

- 原文/译文行高差异、折行、空行；
- 行高同步是否引入滚动抖动；
- F9 拆行、行首 Backspace 合并；
- Tag 原子性与复制/粘贴；
- 真实 memoQ 文档长段落。
