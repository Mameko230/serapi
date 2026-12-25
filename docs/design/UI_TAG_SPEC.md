# Serapi Tag 视觉与交互规范

> 状态：最终方向已选 **F3-B Highlighter / scrim-only**。编辑器与 TM 详情展示、TM/语词检索的 token 片段插入已接入（2026-12-04）；项目 Tag 映射后的颜色/样式在编辑器内生效，未映射 Tag 保留完整胶囊。Quiet Glass 只保留为备选视觉，不再作为默认。
>
> 适用范围：Electron workspace 的 TM/TB 详情、编辑框内联 Tag、片段插入与整句插入。
>
> 关联文档：[桌面端UI规范.md](../archive/1.x-pyqt/DESKTOP_UI_SPEC.md)（PyQt6/Acrylic 历史基线）、[MUST_DO.md](../MUST_DO.md)、[P0_GUARD_INDEX.md](../P0_GUARD_INDEX.md)、[DEV_PITFALLS_AND_TASTE.md](DEV_PITFALLS_AND_TASTE.md)。
>
> 预览：[F3-B 预览](../archive/design-iterations/tag-design-options/option-f3-scrim-only.html) · [F3-B PNG](../archive/design-iterations/tag-design-options/option-f3-scrim-only.png) · [纸底对比](../archive/design-iterations/tag-design-options/option-f3-scrim-comparison.png)

---

## 1. 核心原则

1. **Tag 是原子图形，不是可拆分的文本。**
2. **用户选区优先。** 工具不自动扩选、不自动补全、不因为“看起来不完整”直接拒绝。
3. **原文没有的 Tag，不写入译文。**
4. **颜色是索引，不是装饰。** 配对色只用于识别同一对开/闭 Tag。
5. **闭合 Tag 保留完整身份。** 不可只显示 `/` 或隐藏名称。
6. **玻璃只用于小表面。** 大面板和编辑区不做实时全屏 blur。
7. **不制造抖动。** 输入、滚动、切段不能让 Tag 闪烁或改变布局。

---

## 2. 视觉语言：F3-B Highlighter

### 2.1 总体

- 暖纸 + 墨字，接近“在译文上做记号”的阅读感；
- Tag 不做常驻胶囊：默认只有 marker wash、2px 下划线、配对点和深度刻度；
- 默认全部中性，不预先分配颜色；hover / Tab / click 才给**当前一对**一个强调色；
- 闭合 Tag 保留完整名称，不隐藏、不缩成 `/`；
- 编辑器已有羽化层作为阅读平面，不默认再加 88% 不透明纸底。

### 2.2 结构

```text
┌─ marker wash (16–22%)
│  ┌─ 2px underline
│  │  ┌─ pair dot (neutral → active)
│  │  │  ┌─ depth ticks (1–3)
│  │  │  │  ┌─ name / value
▂  ─  ●  ▏  size 14
```

- **marker wash**：很浅的纸/色带，只提高局部可读性，不形成实体胶囊；
- **underline**：2px；闭合 Tag 用虚线，开 Tag 用实线；
- **pair dot**：默认中性；active 时变成单一强调色，带白描边；
- **depth ticks**：1 / 2 / 3 根中性细竖线，表示嵌套深度；
- **close Tag**：完整名称 + 更轻 wash，保留身份；
- **newline**：只有真正的换行 Tag 使用 `↵`；普通闭合 Tag 不能使用 `↵` 或 `/` 代替。

### 2.3 建议 token

> 具体色值需按主题 token 落地；以下为方向，不要在组件里散落硬编码。

| Token | 用途 |
|---|---|
| `--tag-marker` | 默认 marker wash（16–22%） |
| `--tag-marker-close` | 闭 Tag 更轻的 wash |
| `--tag-underline` | 默认中性下划线 |
| `--tag-dot` | 默认配对点 |
| `--tag-dot-halo` | 配对点白描边 |
| `--tag-active` | 当前对的单一强调色 |
| `--tag-depth` | 嵌套深度刻度 |
| `--tag-focus-ring` | 键盘 focus 环 |
| `--tag-newline` | `↵` 标记 |
| `--tag-paper-fallback` | 极端背景/高对比才使用的局部纸色，默认不启用 |

### 2.4 禁止

- 闭合 Tag 只显示 `/`；
- 隐藏闭合 Tag 的完整名称；
- 默认给每颗 Tag 加 88% 不透明纸底；
- 用彩虹色/颜色表给 10+ Tag 分配永久颜色；
- 用 emoji 当结构图标；
- 给每颗 Tag 加大面积 blur；
- 用 tag 颜色作为唯一信息，不保留完整文本/下划线/深度线。

### 2.5 项目 Tag 映射

编辑器就是预览，不新增只读预览面板。

- 用户尚未在项目 Tag 表添加规则时：Tag 保持完整胶囊/名称，不做颜色或字体替换；
- 用户把 Tag 加入项目表并保存后：颜色/粗体/斜体/下划线应用到文本；
- 已映射 Tag 的视觉收成极细的可编辑 seam，hover/focus 显示完整名称，避免遮挡预览；
- `\n` 作为真实换行 Tag 时加入换行识别列表，按行边界处理，不再显示普通 Tag 胶囊；
- 视觉映射只改渲染，不改已保存 token、换行或写回数据。

> Quiet Glass（色轨 + 玻璃 chip）保留为备选视觉，不再作为默认实现。

---

## 3. 展示模式

### 3.1 TM/TB 详情：full

- 原文和译文都从 token 渲染；
- 有 `srcTokens` / `tgtTokens` 用 token，缺失才回退纯文本；
- 开 Tag：名称 + 值（来自 memoQ `displaytext` / 已归一化显示值）；
- 闭 Tag：完整闭合形态；
- 默认全部中性；同一对开/闭 Tag 由 hover / Tab / click 的单一强调色点亮；
- 不预分配永久配对色；
- 标题/`title` 可看原始 Tag 与属性；
- 不使用 `mq:*` 原始名作为面向人的默认文案。

### 3.2 编辑框：compact

- 与 TM 详情共用同一 token 语言；
- 更小高度、更少信息，不显示完整值；
- 闭 Tag 仍保留完整名称；
- hover / 聚焦看完整属性；
- 不改变 token 数据、光标、选区；
- 不给每颗 Tag 开 `backdrop-filter`；
- 依赖编辑器现有羽化 scrim，不默认加 88% 纸底；
- 仅在极端背景/高对比模式加 30–40% 局部纸色 fallback。

### 3.3 显示值与原始值

- 面向人的名称优先 memoQ `displaytext`；
- 无 displaytext 时用标签名；
- 闭合 Tag 必须有完整闭合身份；
- `mq:*` 原始名只用于内部 API、调试日志和必须匹配模式的高级规则输入。

### 3.4 长文本显示限长（E300）

- 非闭合 Tag 的 pill 正文按显示模式限长：长显最多 32 个 Unicode 字符，短显最多 8 个；超出时保留前 `max-1` 个字符并追加 `…`；
- 完整标签始终保留在 `title` / `data-label`（悬浮、读屏与规则投影刷新使用），不进入编辑文本；
- 闭合 Tag 仍保留完整可见身份（3.1–3.3 不变）；`hidden` 规则保持其既有缩写语义；
- 只改变显示投影，不改 token、复制、写回、`data-tag-id` 或 `nativeRef`；源/译编辑器使用同一规则；
- 守卫：`tests/test_tag_label_limit.js`；真实文档/构建验收见 `docs/SMOKE.md` E300。

---

## 4. Tag 插入语义

### 4.1 原子选区

- Tag 在 UI 中是一个整体图形；
- 选区覆盖到它，整个 token 写入；
- 选区没覆盖，不写入；
- 不允许“只写半个 Tag”；
- 不自动扩选到完整 Tag 对；
- 不自动补全未选中的开/闭 Tag；
- 用户选错由用户承担，合法性交给 memoQ 校验。

### 4.2 原文校验

- 当前原文存在同类/同空值 Tag，才写入该 Tag；
- 原文没有，直接不写；
- 同类空值 Tag 不要求和原文位置逐行对齐；
- 多行 newline tag 不要求和原文一一对齐。
- 剪贴板粘贴走同一原文校验：按当前目的地原文的 native 身份绑定，只插入可绑定 Tag；未匹配的普通 Tag 跳过并计数，不采用写回的外来 Tag 兜底（E378，见 4.6）。

### 4.3 片段与整句

- 整句插入和选区片段插入共用同一条 token 路径；
- 不再用 `selection.toString()` 这种纯文本路径；
- 从 DOM 选区映射回 token range；
- 选区两端落在 Tag 图形内时，按整个 Tag 处理；
- 覆盖范围由用户在**当前译文**的选区决定；
- caret 插入；有选区则替换选区；
- 跨行按 newline token 拆行，不默认整段覆盖。

### 4.4 P0-06

- 对齐原文的空目标行不得生成尾部换行 Tag；
- 写前后对比行数/tag 数；
- 插入、拆分、合并都必须保持换行 Tag 不丢不多。

### 4.5 需要补的守卫

- token slice 单测：整句 / 片段 / 半 Tag 选区；
- source tag 存在/不存在；
- 多行 newline；
- 目标 caret/选区两种插入；
- P0-06 行数/tag 数回归；
- 真机 E164：TM 多行 Tag 插入、片段插入、闭 Tag 完整性。

### 4.6 剪贴板与粘贴校验（E378 / E384）

> 用户确认的 Q3/Q4A/Q5 计划；当前只确认离线/模块证据，安装版真机步骤见 `docs/SMOKE.md` E378。

- **单列复制**：只读选区所在的列——原文列 `.code-row .source-text` 或译文列 `.b-target-line`。按行裁剪选区，首尾行只取所选 span，行间插入换行，裁掉尾部换行；**不读取**行号、行网格、目标行号/计数、另一列、行分隔线或右侧每行字数/总统计。Tag pill 原子处理：选区边界落在 pill 内时按整颗 Tag 处理。
- **剪切（E384）**：`cut` 事件必须走与 `copy` 相同的选区提取和自包含 payload（不能依赖浏览器原生 cut 的纯文本）。仅当选区只位于可编辑译文列：`preventDefault()`、写入三种格式，再用 `execCommand("delete")` 走原生 `beforeinput/input` 删除事务，让模型从 DOM 重建（不直接 `range.deleteContents()`）。选区只位于只读原文列、跨原文/译文两列或锁定段：不删除任何内容；原文-cut 按复制写入完整 payload，mixed 只写 `text/plain`（不含 Tag）并 toast 说明未删除。若 `execCommand("delete")` 失败，保留已写入的 payload 并提示「剪切未生效，已按复制处理」。
- **Tag 单 pill 剪切**：与复制单 pill 相同，plain 只含可读标签文本（无前导换行），HTML/MIME payload 携带完整 Tag 身份和 `nativeRef`；粘贴按当前目的地原文绑定。不得再把浏览器默认 cut 的纯文本当成回退来源。
- **跨行 Tag 身份**：原文列跨行时，行间换行携带 `srcRuns` 中真实换行 Tag 的身份（`{t:"newline",token}` / 原生换行 Tag run）；译文列跨行时按当前原文换行模板按序派生身份，没有可用模板时用普通 `{t:"newline"}`。普通 Tag 与换行 Tag 都保留完整 `nativeRef` 并标记 `copyOfSource`。
- **跨列混合选区**：选区同时含原文与译文列内容时只写 `text/plain`（两列所选可读文本），不写 Tag、HTML metadata 或自定义 MIME；toast 明确提示已按纯文本复制、不含 Tag。
- **自包含 payload（v2）**：
  - `application/x-serapi-fragment`：JSON `{v:2, kind:"serapi-fragment", mime, text, tokens}`；`tokens` 为规范扁平 token 流 `{t:"text",v} | {t:"tag",...} | {t:"newline"}`，换行 Tag 为 NEWLINE 分类的 `{t:"tag"}` token，普通换行为 `{t:"newline"}`；
  - `text/html`：同一 metadata 的 URL-encoded JSON 写入 `data-serapi-fragment` 属性并带注释镜像，正文为转义文本与 Tag 显示；不复用易失的 `data-tag-id`；
  - `text/plain`：只含可读文本（Tag 显示为可见标签文本，不含 token JSON/`nativeRef`/metadata）；
  - 不写盘、不写 localStorage、不发网络；不依赖 30s 内存缓存，窗口 blur 不清空；跨段/跨文档在同一应用会话有效，跨应用重启不保证（外部工具只留纯文本时按纯文本回退）。
- **粘贴（仅译文编辑器）**：
  - 普通 Tag 用 `TagCore.sourceOccurrences` + `TagCore.bindSourceTags` 按**当前目的地段原文**校验与绑定，只插入带 `nativeRef` 的结果；未匹配的普通 Tag 跳过，周围文本照常插入；不使用写回的外来 Tag 兜底插入未绑定 Tag；
  - 换行 Tag 同样校验：匹配当前原文同类换行模板时绑定目的地模板；没有对应模板时不插入该 Tag，保留普通换行 `{t:"newline"}` 让文本仍跨行；两者都计入跳过数；
  - 有跳过的 Tag token 时 toast：`跳过 N 个当前原文没有的 Tag`（N 为未绑定普通 Tag + 未绑定换行 Tag 总数）；
  - 外部纯文本、只保留 `text/plain` 的剪贴板管理器、或没有本 payload metadata 的外部 HTML（含 `data-tag-id` pill）一律按纯文本插入，不猜 Tag、不重建 Tag 胶囊（`sanitizeHtml` 只保留可读文本）；
  - 单 pill 快捷复制（聚焦 pill Ctrl+C / 复制事件）继续保留 Tag 身份；粘贴到缺少该 Tag 的段时跳过并计数，不插入未绑定 Tag；
  - 粘贴后用同一 token 投影刷新右侧行/字统计；多行粘贴按顺序插入并在行拆分后同步定位新行光标，模型 `tgtRuns/tgtLines/tgt` 与 DOM 行数一致。
- **守卫**：`tests/test_clipboard_e378.js`（纯 token 管线 + 真实 `target-selection` DOM 事件：copy/cut 三格式 MIME、mixed 提示、跳过计数、`execCommand("delete")` 与失败回退、粘贴绑定/多行光标/limit 刷新）、`tests/test_confirm_badge_e383.js`（待核验/状态行为）、`electron/tests/workspace-contract.js`、`docs/SMOKE.md` E378 / E384。

---

## 5. 玻璃与性能边界

- 页面底层可以有一层静态 Acrylic；
- 大卡片/编辑区保持薄透但静态的层级；
- 玻璃集中在 Tag、按钮、小浮层；
- 不在大面板上叠多层 `backdrop-filter`；
- 编辑框 Tag 默认只做半透明 + 高光 + 轻阴影；
- 只有 hover/focus 的 Tag 或详情中少量 Tag 才考虑真实 blur；
- 背景/主题变化不能让 Tag 对比度掉到不可读。

### 5.1 已有羽化层优先

编辑器已有 `.editor::before` 静态羽化层，TM/详情侧栏也有 `.rail-reading-layer`。实际接入时不要默认再给 Tag 加一层 88% 不透明纸底，否则 F/highlighter 会退化成小胶囊：

- 羽化层存在时：Tag 深墨字 + 2px 下划线 + 带白描边的配对点；
- marker wash 保持 16–22%；
- 只有高对比模式或背景亮度混合特别严重时，才加约 30–40% 的局部纸色；
- `glass-low-alpha` 只移除 blur，不移除 scrim；
- `bg-edge-only` 下编辑器本身是不透明面板，也不需要额外纸底；
- 不给每颗 Tag 加 `backdrop-filter`。

---

## 6. 可访问性

- 所有交互 Tag 可 Tab 聚焦；
- focus ring 可见，不能只靠 hover；
- `title` 或可访问名称包含完整 Tag 信息；
- 颜色不是唯一信息载体：完整名称、rail、depth 至少保留两种；
- 支持 `prefers-reduced-motion`；
- 深浅主题都要检查对比度；
- 不使用纯 emoji 作为语义图标。

---

## 7. 实现顺序

1. 抽统一 token renderer；
2. TM/TB 详情 full 模式（先只读展示，不动插入）；
3. 编辑框 compact 模式；
4. token-aware 片段插入 + 原文校验 + 跨行拆行；
5. 补守卫、E164 真机；
6. 最后才讨论真实 blur / 动效增强。

---

## 8. 当前不做

- 不为了“结构合法”自动补齐开/闭 Tag；
- 不把 Tag 拆成文本；
- 不把闭合 Tag 简化为 `/`；
- 不给编辑框每颗 Tag 加实时 blur；
- 不在没有用户确认前改应用代码。
