# Tag 视觉方案：两批方向

> 所有方案共用同一套语义：Tag 原子、开/闭成对、嵌套深度、完整闭合名称、真正换行才用 `↵`。
>
> 第一批是 A/B/C；第二批 D/E/F 更明确地脱离了玻璃、Figma、Apple 语汇，分别走朱印索引、制图标注、荧光批注。
>
> 预览只用于比较视觉，不代表应用已接入。规范见 [../UI_TAG_SPEC.md](../../../design/UI_TAG_SPEC.md)。

## A · Quiet Glass

![Option A](option-a-quiet-glass.png)

- 中性磨砂 chip，配对色只在 2px 色轨；
- 最接近当前 Serapi 的暖纸 + Acrylic 风格；
- 层级最稳，适合作为默认方案；
- 小面积模糊，编辑框不逐 Tag blur。

**适合：** 保持现有品牌连续性，TM 详情与编辑器统一。

**代价：** 彩色玻璃如果用多了会重新变得“装饰化”，需要严格控制 tint。

- [HTML](option-a-quiet-glass.html)

## B · Paper Ledger

![Option B](option-b-paper-ledger.png)

- 去掉玻璃和发光，把 Tag 做成纸面批注；
- 配对色变成一条同色下划线；
- 对比度高、阅读感强，适合长文档；
- 书卷气最重，和现有暖纸背景最自然。

**适合：** 更“编辑/出版”的产品气质，长时间阅读、校对。

**代价：** 比 A 少了现代工具感；深色主题需要单独设计，不能直接反色。

- [HTML](option-b-paper-ledger.html)

## C · Figma Mono

![Option C](option-c-figma-mono.png)

- 锐利、紧凑、无模糊；
- 中性 chip + 一个配对色点；
- 密度最高，最接近 Figma/专业编辑器；
- 编辑框 18px chip，不抢正文。

**适合：** 高密度编辑器，TM 详情与译文行都保持工具感。

**代价：** 气质偏冷，和 Serapi 当前的暖色/玉色品牌关系需要再调一版 token；色点比色轨更依赖颜色识别。

- [HTML](option-c-figma-mono.html)

## D · Vermilion Index

![Option D](option-d-vermilion-index.png)

- 纸、墨、朱印；Tag 是带编号的**边注**，不是胶囊；
- 同一编号 + 同色左边线 = 同一对；
- 编号让配对不依赖颜色，闭合名称完整；
- 适合偏日文/中文编辑、出版、审校的产品气质。

**代价：** 比 A/B/C 更有“纸本”个性；如果产品希望更中性，D 会显得太文学。

- [HTML](option-d-vermilion-index.html)

## E · Blueprint

![Option E](option-e-blueprint.png)

- 制图标注：Tag 是带编号的**工程标记**；
- 细网格、蓝灰纸面、直角矩形，完全没有玻璃/发光；
- 编号 + 左边线配对，信息密度高；
- 最适合“专业工具/工程感”的定位。

**代价：** 冷感最强，和 Serapi 的暖玉色品牌需要调和；并不适合所有用户。

- [HTML](option-e-blueprint.html)

## F · Highlighter

![Option F](option-f-highlighter.png)

- 像在纸上划荧光笔：Tag 是一条 marker wash + 右上小点；
- 没有独立胶囊轮廓，Tag 和正文融合得最好；
- 暖、轻、阅读阻力低，适合长段落；
- 闭合 Tag 仍写完整名称，但视觉上更轻。

**代价：** 看起来最“手账/笔记”，需要控制标记颜色数量，否则会花。

- [HTML](option-f-highlighter.html)

## F2 · Highlighter / Readable

![Option F2](option-f2-readable.png)

在 F 的基础上针对“低透明度/复杂背景”做的可读性回退：

- 文字仍然是墨色，不受 marker 颜色影响；
- marker wash 换成**近不透明纸底**，不再靠背景透出；
- 配对色点增加白描边和圆形/方形/菱形，颜色只做辅助；
- 闭合 Tag 仍保留完整名称；
- 不使用每颗 Tag 的 backdrop blur。

**代价：** 纸底会让 Tag 比原版 F 稍微“实体”一点，但仍然是 marker 形态，不是独立胶囊。

- [HTML](option-f2-readable.html)

## F3 · Zero-Glass / Pair on Demand

![Option F3](option-f3-zero-glass.png)

针对“玻璃透明度 0 + 一长段 10 多个 Tag + 很多单独闭合 Tag”的原始版本：

- 原始 mock 用**近不透明纸底**，证明零玻璃也能读；
- 默认**全部中性**，不预先分配颜色；
- hover / Tab / click 只点亮**当前一对**；
- 单独闭合 Tag 没有可配对的开标签时，只点亮自身；
- 闭合 Tag 始终显示完整名称；
- 不用颜色表，所以 10 个、20 个 Tag 都不会出现“颜色不够用”。

**代价：** 默认状态没有配对视认，需要 hover/点击才能看关系；但静态阅读时标签名本身就是信息。

- [A mock HTML](option-f3-zero-glass.html)
- 对比截图：[88% 纸底 vs 只靠 scrim vs scrim + 35% 局部纸色](option-f3-scrim-comparison.png)

### 最终选择：F3-B（scrim only）

用户选择 **B：只依赖编辑器现有羽化层**，不默认加 88% 纸底。

![Final F3-B](option-f3-scrim-only.png)

- Tag 只保留 16–22% marker wash；
- 深墨字 + 2px 下划线 + 带白描边的配对点；
- 默认全部中性，不预分配颜色；
- active pair 才使用一个强调色；
- 单独闭合 Tag 只高亮自身；
- 闭合名称始终完整。

- [F3-B HTML](option-f3-scrim-only.html)

### F3 与现有羽化层的关系

F3 预览里的“纸底”是独立 mock 的兜底，不代表应用里要再加一层厚纸底。

当前编辑器已经有 `.editor::before` 的静态羽化层：

- `has-window-bg` 时默认显示；
- 即使 `editorOpacity=0`，`refreshGlassScrim()` 也会给 scrim 一个最低透明度；
- `glass-low-alpha` 只去掉 backdrop-filter，不去掉 scrim；
- `bg-edge-only` 下编辑器直接使用不透明面板。

因此实际接入时建议：

```text
编辑器 / TM 详情：不再加 88% 不透明纸底
→ 继续用现有羽化层作为底
→ Tag 用深墨字 + 2px 下划线 + 带白描边的配对点
→ marker wash 可以保留 16–22%
```

只有在“高对比模式”或背景亮度混合特别严重时，才给 marker 增加 **约 30–40% 的局部纸色**，而不是整块 88% 纸底。否则 F 会重新变成小胶囊，损失原来的阅读感。

## 我的倾向

- **想要最有编辑气质：D**。编号和朱印让它不只是“彩色文字”，而是有索引系统的 Tag。
- **想要最强的专业工具感：E**。如果 Serapi 想更“工程/技术”，E 最独特。
- **喜欢 F 的阅读感，又要透明背景可用：F3-B**。默认中性 + 当前对单色点亮，避免颜色表爆炸。
- **F2** 是 F 的可读性补丁；F3-B 更适合“10+ Tag、单独闭合 Tag”的真实场景。

如果只选一个整体方向，最终选择是 **F3-B**：它保留 F 的 marker 阅读感，又解决了透明背景和多 Tag 的颜色分配问题。

编辑框可以直接使用 F3-B：现有羽化层 + 中性 marker，hover/点击时只点亮当前 Tag/当前对，不需要为每颗 Tag 预先配色，也不加 88% 纸底。

## 统一约束

- 不把 Tag 拆成文本；
- 闭合 Tag 保留完整名称，不缩成 `/`；
- 嵌套深度用刻度，不只靠颜色；
- 只有真正换行 Tag 用 `↵`；
- hover / Tab 成对点亮；
- 支持 `prefers-reduced-motion`；
- 不在大面板叠实时 blur；编辑框不逐 Tag 加 blur。
