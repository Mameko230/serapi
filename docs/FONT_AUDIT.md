# 字体/字号审计

> 生成命令：`python scripts/font_audit.py --write`。这是清单，不是自动迁移；layout 列只是风险提示。

## 汇总

```text
文件: electron/workspace/styles.css, electron/tabstrip/index.html
font-family/font-size 声明: 346
已走 token/calc: 79
裸 font-family: 0
裸 font-size: 267
可能布局绑定（含 height/line-height/组件 selector）: 337
```

## 分类与批次

- `token`：已经使用 `var()`/`calc()`/继承值，不改。
- `裸值` + 无布局风险：优先迁移到 `--ui-font-*` 语义 token；一批只改同一类选择器。
- `裸值` + 布局风险：先确认是否与固定行高/控件高度/画布绑定；保留时必须在选择器旁注释原因。
- 编辑器 `--editor-fs`、Tag pill、按钮/图标固定尺寸不机械替换。
- 每批迁移后跑全量测试、Electron contracts，并用合成数据做字号/行高视觉对比；不要一次改 262 处。

## 清单

| # | 文件:行 | 模块段 | 选择器 | 属性 | 当前值 | 状态 | 布局风险 |
|---:|---|---|---|---|---|---|---|
| 1 | `electron/workspace/styles.css:82` | base/shell (owner: shared)
   Tokens, reset and app chrome. Keep feature selectors out of this section. | `body` | `font-family` | `var(--font-ui)` | token | 审查 |
| 2 | `electron/workspace/styles.css:82` | base/shell (owner: shared)
   Tokens, reset and app chrome. Keep feature selectors out of this section. | `body` | `font-size` | `14px` | 裸值 | 审查 |
| 3 | `electron/workspace/styles.css:93` | base/shell (owner: shared)
   Tokens, reset and app chrome. Keep feature selectors out of this section. | `.mono` | `font-family` | `var(--font-mono)` | token |  |
| 4 | `electron/workspace/styles.css:97` | base/shell (owner: shared)
   Tokens, reset and app chrome. Keep feature selectors out of this section. | `kbd` | `font-family` | `var(--font-mono)` | token | 审查 |
| 5 | `electron/workspace/styles.css:97` | base/shell (owner: shared)
   Tokens, reset and app chrome. Keep feature selectors out of this section. | `kbd` | `font-size` | `10px` | 裸值 | 审查 |
| 6 | `electron/workspace/styles.css:129` | shell (owner: shared) — top bar | `.brand-name` | `font-family` | `var(--font-brand)` | token | 审查 |
| 7 | `electron/workspace/styles.css:129` | shell (owner: shared) — top bar | `.brand-name` | `font-size` | `22px` | 裸值 | 审查 |
| 8 | `electron/workspace/styles.css:130` | shell (owner: shared) — top bar | `.crumb` | `font-size` | `12px` | 裸值 | 审查 |
| 9 | `electron/workspace/styles.css:132` | shell (owner: shared) — top bar | `.lang` | `font-size` | `9px` | 裸值 | 审查 |
| 10 | `electron/workspace/styles.css:141` | shell (owner: shared) — top bar | `.command span` | `font-size` | `12px` | 裸值 | 审查 |
| 11 | `electron/workspace/styles.css:151` | shell (owner: shared) — top bar | `.conn` | `font-size` | `10px` | 裸值 | 审查 |
| 12 | `electron/workspace/styles.css:162` | shell (owner: shared) — top bar | `.more-menu button` | `font-size` | `12px` | 裸值 | 审查 |
| 13 | `electron/workspace/styles.css:169` | shell (owner: shared) — top bar | `.more-punct-head` | `font-size` | `11px` | 裸值 | 审查 |
| 14 | `electron/workspace/styles.css:170` | shell (owner: shared) — top bar | `.more-punct-hint` | `font-size` | `8px` | 裸值 | 审查 |
| 15 | `electron/workspace/styles.css:172` | shell (owner: shared) — top bar | `.more-punct .segmented button` | `font-size` | `10px` | 裸值 | 审查 |
| 16 | `electron/workspace/styles.css:173` | shell (owner: shared) — top bar | `.more-punct-check` | `font-size` | `9px` | 裸值 | 审查 |
| 17 | `electron/workspace/styles.css:182` | shell (owner: shared) — top bar | `.punct-tip-name` | `font-size` | `11px` | 裸值 | 审查 |
| 18 | `electron/workspace/styles.css:184` | shell (owner: shared) — top bar | `.punct-tip-actions button` | `font-size` | `9px` | 裸值 | 审查 |
| 19 | `electron/workspace/styles.css:296` | shell (owner: shared) — top bar | `.eyebrow` | `font-size` | `9px` | 裸值 | 审查 |
| 20 | `electron/workspace/styles.css:297` | shell (owner: shared) — top bar | `.count` | `font-family` | `var(--font-ui)` | token | 审查 |
| 21 | `electron/workspace/styles.css:297` | shell (owner: shared) — top bar | `.count` | `font-size` | `11.5px` | 裸值 | 审查 |
| 22 | `electron/workspace/styles.css:302` | filter/segments (owner: workspace-filter) — left segment list | `.panel-head h2, .rail-head h2` | `font-size` | `16px` | 裸值 | 审查 |
| 23 | `electron/workspace/styles.css:307` | filter/segments (owner: workspace-filter) — left segment list | `.filter` | `font-family` | `var(--font-ui)` | token | 审查 |
| 24 | `electron/workspace/styles.css:307` | filter/segments (owner: workspace-filter) — left segment list | `.filter` | `font-size` | `var(--ui-font-control-size)` | token | 审查 |
| 25 | `electron/workspace/styles.css:338` | filter/segments (owner: workspace-filter) — left segment list | `.seg-no` | `font-family` | `var(--font-mono)` | token | 审查 |
| 26 | `electron/workspace/styles.css:338` | filter/segments (owner: workspace-filter) — left segment list | `.seg-no` | `font-size` | `10px` | 裸值 | 审查 |
| 27 | `electron/workspace/styles.css:346` | filter/segments (owner: workspace-filter) — left segment list | `.seg-src` | `font-size` | `11px` | 裸值 | 审查 |
| 28 | `electron/workspace/styles.css:347` | filter/segments (owner: workspace-filter) — left segment list | `.seg-tgt` | `font-size` | `12px` | 裸值 | 审查 |
| 29 | `electron/workspace/styles.css:349` | filter/segments (owner: workspace-filter) — left segment list | `.badge` | `font-size` | `9px` | 裸值 | 审查 |
| 30 | `electron/workspace/styles.css:356` | filter/segments (owner: workspace-filter) — left segment list | `.seg-rate` | `font-family` | `var(--font-mono)` | token | 审查 |
| 31 | `electron/workspace/styles.css:356` | filter/segments (owner: workspace-filter) — left segment list | `.seg-rate` | `font-size` | `9px` | 裸值 | 审查 |
| 32 | `electron/workspace/styles.css:357` | filter/segments (owner: workspace-filter) — left segment list | `.seg-qas` | `font-size` | `9px` | 裸值 | 审查 |
| 33 | `electron/workspace/styles.css:359` | filter/segments (owner: workspace-filter) — left segment list | `.seg-lock` | `font-size` | `9px` | 裸值 | 审查 |
| 34 | `electron/workspace/styles.css:360` | filter/segments (owner: workspace-filter) — left segment list | `.seg-draft` | `font-family` | `var(--font-ui)` | token | 审查 |
| 35 | `electron/workspace/styles.css:360` | filter/segments (owner: workspace-filter) — left segment list | `.seg-draft` | `font-size` | `var(--ui-font-caption)` | token | 审查 |
| 36 | `electron/workspace/styles.css:361` | filter/segments (owner: workspace-filter) — left segment list | `.seg-foot` | `font-size` | `9px` | 裸值 | 审查 |
| 37 | `electron/workspace/styles.css:370` | target-editor (owner: workspace-editor) — center/editor | `.speaker-chip` | `font-size` | `9px` | 裸值 | 审查 |
| 38 | `electron/workspace/styles.css:372` | target-editor (owner: workspace-editor) — center/editor | `.text-btn` | `font-size` | `10px` | 裸值 | 审查 |
| 39 | `electron/workspace/styles.css:382` | target-editor (owner: workspace-editor) — center/editor | `.ctx-no` | `font-family` | `var(--font-mono)` | token | 审查 |
| 40 | `electron/workspace/styles.css:382` | target-editor (owner: workspace-editor) — center/editor | `.ctx-no` | `font-size` | `8px` | 裸值 | 审查 |
| 41 | `electron/workspace/styles.css:383` | target-editor (owner: workspace-editor) — center/editor | `.ctx-src` | `font-size` | `10px` | 裸值 | 审查 |
| 42 | `electron/workspace/styles.css:410` | target-editor (owner: workspace-editor) — center/editor | `.limit-pop-head b` | `font-size` | `12px` | 裸值 | 审查 |
| 43 | `electron/workspace/styles.css:412` | target-editor (owner: workspace-editor) — center/editor | `.limit-pop-grid label` | `font-size` | `9px` | 裸值 | 审查 |
| 44 | `electron/workspace/styles.css:413` | target-editor (owner: workspace-editor) — center/editor | `.limit-pop-grid label span` | `font-size` | `8px` | 裸值 | 审查 |
| 45 | `electron/workspace/styles.css:415` | target-editor (owner: workspace-editor) — center/editor | `.limit-pop-note` | `font-size` | `8px` | 裸值 | 审查 |
| 46 | `electron/workspace/styles.css:416` | target-editor (owner: workspace-editor) — center/editor | `.limit-pop-row` | `font-size` | `9px` | 裸值 | 审查 |
| 47 | `electron/workspace/styles.css:419` | target-editor (owner: workspace-editor) — center/editor | `.limit-pop-actions .primary-btn, .limit-pop-actions .ghost-btn` | `font-size` | `9px` | 裸值 | 审查 |
| 48 | `electron/workspace/styles.css:420` | target-editor (owner: workspace-editor) — center/editor | `.limit-pop-foot` | `font-size` | `8px` | 裸值 | 审查 |
| 49 | `electron/workspace/styles.css:452` | target-editor (owner: workspace-editor) — center/editor | `.action-tooltip` | `font-size` | `10px` | 裸值 | 审查 |
| 50 | `electron/workspace/styles.css:459` | target-editor (owner: workspace-editor) — center/editor | `.action-tooltip b` | `font-size` | `11px` | 裸值 | 审查 |
| 51 | `electron/workspace/styles.css:461` | target-editor (owner: workspace-editor) — center/editor | `.action-tooltip kbd` | `font-size` | `9px` | 裸值 | 审查 |
| 52 | `electron/workspace/styles.css:469` | target-editor (owner: workspace-editor) — center/editor | `.editor-meta` | `font-size` | `11.5px` | 裸值 | 审查 |
| 53 | `electron/workspace/styles.css:472` | target-editor (owner: workspace-editor) — center/editor | `.editor-stat` | `font-family` | `var(--font-ui)` | token | 审查 |
| 54 | `electron/workspace/styles.css:472` | target-editor (owner: workspace-editor) — center/editor | `.editor-stat` | `font-size` | `11.5px` | 裸值 | 审查 |
| 55 | `electron/workspace/styles.css:478` | target-editor (owner: workspace-editor) — center/editor | `.cols-head` | `font-size` | `9px` | 裸值 | 审查 |
| 56 | `electron/workspace/styles.css:485` | target-editor (owner: workspace-editor) — center/editor | `.col-hint` | `font-size` | `9px` | 裸值 | 审查 |
| 57 | `electron/workspace/styles.css:518` | target-editor (owner: workspace-editor) — center/editor | `.line-no` | `font-family` | `var(--font-mono)` | token | 审查 |
| 58 | `electron/workspace/styles.css:518` | target-editor (owner: workspace-editor) — center/editor | `.line-no` | `font-size` | `10px` | 裸值 | 审查 |
| 59 | `electron/workspace/styles.css:536` | target-editor (owner: workspace-editor) — center/editor | `.col-resizer::after` | `font-size` | `10px` | 裸值 | 审查 |
| 60 | `electron/workspace/styles.css:547` | target-editor (owner: workspace-editor) — center/editor | `.line-text` | `font-size` | `calc(var(--editor-fs, 16px) * .94)` | token | 审查 |
| 61 | `electron/workspace/styles.css:553` | target-editor (owner: workspace-editor) — center/editor | `.source-text` | `font-family` | `var(--font-src, var(--font-ui))` | token |  |
| 62 | `electron/workspace/styles.css:554` | target-editor (owner: workspace-editor) — center/editor | `.source-text .font-latin` | `font-family` | `var(--font-latin, var(--font-src))` | token |  |
| 63 | `electron/workspace/styles.css:556` | target-editor (owner: workspace-editor) — center/editor | `.line-text.target-text` | `font-size` | `var(--editor-fs, 16px)` | token | 审查 |
| 64 | `electron/workspace/styles.css:556` | target-editor (owner: workspace-editor) — center/editor | `.line-text.target-text` | `font-family` | `var(--font-tgt, var(--font-ui))` | token | 审查 |
| 65 | `electron/workspace/styles.css:558` | target-editor (owner: workspace-editor) — center/editor | `.b-target-editor` | `font-family` | `var(--font-tgt, var(--font-ui))` | token | 审查 |
| 66 | `electron/workspace/styles.css:603` | target-editor (owner: workspace-editor) — center/editor | `.target-text .font-latin` | `font-family` | `var(--font-latin, var(--font-tgt))` | token |  |
| 67 | `electron/workspace/styles.css:625` | target-editor (owner: workspace-editor) — center/editor | `.tag` | `font-size` | `10px` | 裸值 | 审查 |
| 68 | `electron/workspace/styles.css:625` | target-editor (owner: workspace-editor) — center/editor | `.tag` | `font-family` | `var(--font-mono)` | token | 审查 |
| 69 | `electron/workspace/styles.css:628` | target-editor (owner: workspace-editor) — center/editor | `.editor-foot` | `font-size` | `10.5px` | 裸值 | 审查 |
| 70 | `electron/workspace/styles.css:645` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.rail-link` | `font-size` | `10px` | 裸值 | 审查 |
| 71 | `electron/workspace/styles.css:655` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.rail-link b` | `font-size` | `9px` | 裸值 | 审查 |
| 72 | `electron/workspace/styles.css:665` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.rail-id` | `font-family` | `var(--font-mono)` | token | 审查 |
| 73 | `electron/workspace/styles.css:665` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.rail-id` | `font-size` | `10px` | 裸值 | 审查 |
| 74 | `electron/workspace/styles.css:667` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.section-head` | `font-family` | `var(--font-ui)` | token | 审查 |
| 75 | `electron/workspace/styles.css:667` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.section-head` | `font-size` | `9px` | 裸值 | 审查 |
| 76 | `electron/workspace/styles.css:668` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.section-head b` | `font-family` | `var(--font-ui)` | token |  |
| 77 | `electron/workspace/styles.css:669` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.section-note` | `font-size` | `8px` | 裸值 | 审查 |
| 78 | `electron/workspace/styles.css:670` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.severity-summary` | `font-size` | `8px` | 裸值 | 审查 |
| 79 | `electron/workspace/styles.css:675` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-scope` | `font-family` | `var(--font-ui)` | token | 审查 |
| 80 | `electron/workspace/styles.css:675` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-scope` | `font-size` | `var(--ui-font-caption)` | token | 审查 |
| 81 | `electron/workspace/styles.css:680` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-scope .text-btn` | `font-family` | `var(--font-ui)` | token | 审查 |
| 82 | `electron/workspace/styles.css:680` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-scope .text-btn` | `font-size` | `var(--ui-font-caption)` | token | 审查 |
| 83 | `electron/workspace/styles.css:687` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-quote-find` | `font-family` | `var(--font-ui)` | token | 审查 |
| 84 | `electron/workspace/styles.css:687` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-quote-find` | `font-size` | `var(--ui-font-caption)` | token | 审查 |
| 85 | `electron/workspace/styles.css:693` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-icon` | `font-size` | `9px` | 裸值 | 审查 |
| 86 | `electron/workspace/styles.css:696` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-line` | `font-family` | `var(--font-mono)` | token | 审查 |
| 87 | `electron/workspace/styles.css:696` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-line` | `font-size` | `9px` | 裸值 | 审查 |
| 88 | `electron/workspace/styles.css:697` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-rule` | `font-size` | `11px` | 裸值 | 审查 |
| 89 | `electron/workspace/styles.css:698` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-msg` | `font-size` | `9px` | 裸值 | 审查 |
| 90 | `electron/workspace/styles.css:702` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.qa-group-summary` | `font-size` | `11px` | 裸值 | 审查 |
| 91 | `electron/workspace/styles.css:722` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.similar-score` | `font-size` | `10px` | 裸值 | 审查 |
| 92 | `electron/workspace/styles.css:723` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.similar-preview` | `font-size` | `11.5px` | 裸值 | 审查 |
| 93 | `electron/workspace/styles.css:728` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.similar-preview.target` | `font-size` | `11px` | 裸值 | 审查 |
| 94 | `electron/workspace/styles.css:729` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.similar-detail` | `font-size` | `11px` | 裸值 | 审查 |
| 95 | `electron/workspace/styles.css:734` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.similar-close` | `font-size` | `9px` | 裸值 | 审查 |
| 96 | `electron/workspace/styles.css:742` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.similar-src` | `font-size` | `12px` | 裸值 | 审查 |
| 97 | `electron/workspace/styles.css:743` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.similar-tgt` | `font-size` | `11px` | 裸值 | 审查 |
| 98 | `electron/workspace/styles.css:750` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.similar-actions button` | `font-size` | `9px` | 裸值 | 审查 |
| 99 | `electron/workspace/styles.css:754` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.similar-empty` | `font-size` | `9px` | 裸值 | 审查 |
| 100 | `electron/workspace/styles.css:770` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.mini-filter` | `font-size` | `8px` | 裸值 | 审查 |
| 101 | `electron/workspace/styles.css:803` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.hit-rate` | `font-family` | `var(--font-mono)` | token | 审查 |
| 102 | `electron/workspace/styles.css:803` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.hit-rate` | `font-size` | `9px` | 裸值 | 审查 |
| 103 | `electron/workspace/styles.css:805` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.hit-src` | `font-size` | `10.5px` | 裸值 | 审查 |
| 104 | `electron/workspace/styles.css:806` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.hit-tgt` | `font-size` | `11.5px` | 裸值 | 审查 |
| 105 | `electron/workspace/styles.css:813` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.tm-tag-preview` | `font-size` | `9px` | 裸值 | 审查 |
| 106 | `electron/workspace/styles.css:822` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.hit-detail` | `font-size` | `12px` | 裸值 | 审查 |
| 107 | `electron/workspace/styles.css:833` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.hit-detail.expanded` | `font-size` | `13px` | 裸值 | 审查 |
| 108 | `electron/workspace/styles.css:843` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.hit-detail .detail-title` | `font-size` | `13px` | 裸值 | 审查 |
| 109 | `electron/workspace/styles.css:849` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.detail-rate` | `font-family` | `var(--font-mono)` | token |  |
| 110 | `electron/workspace/styles.css:850` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.detail-meta` | `font-size` | `11.5px` | 裸值 | 审查 |
| 111 | `electron/workspace/styles.css:852` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.detail-updated, .detail-created` | `font-size` | `11.5px` | 裸值 | 审查 |
| 112 | `electron/workspace/styles.css:853` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.detail-updated span, .detail-created span` | `font-size` | `11.5px` | 裸值 | 审查 |
| 113 | `electron/workspace/styles.css:855` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `body.ui-font-comfortable .detail-updated, body.ui-font-comfortable .detail-created, body.ui-font-comfortable .detail-updated span, body.ui-font-comfortable .detail-created span, body.ui-font-comfortable .detail-updated b, body.ui-font-comfortable .detail-created b` | `font-size` | `12.5px` | 裸值 | 审查 |
| 114 | `electron/workspace/styles.css:858` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.detail-tb` | `font-size` | `11px` | 裸值 | 审查 |
| 115 | `electron/workspace/styles.css:859` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.detail-tb span` | `font-family` | `var(--font-mono)` | token |  |
| 116 | `electron/workspace/styles.css:863` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.detail-segments span` | `font-size` | `11px` | 裸值 | 审查 |
| 117 | `electron/workspace/styles.css:864` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.detail-segments p` | `font-size` | `var(--detail-content-size)` | token | 审查 |
| 118 | `electron/workspace/styles.css:871` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.tm-detail-label` | `font-size` | `11px` | 裸值 | 审查 |
| 119 | `electron/workspace/styles.css:872` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.tm-detail-text` | `font-size` | `var(--detail-content-size)` | token | 审查 |
| 120 | `electron/workspace/styles.css:873` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.tm-inline-diff` | `font-size` | `var(--detail-content-size)` | token | 审查 |
| 121 | `electron/workspace/styles.css:884` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.tm-struct-note` | `font-size` | `10px` | 裸值 | 审查 |
| 122 | `electron/workspace/styles.css:886` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.detail-actions` | `font-size` | `10.5px` | 裸值 | 审查 |
| 123 | `electron/workspace/styles.css:899` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.section-chevron` | `font-size` | `10px` | 裸值 | 审查 |
| 124 | `electron/workspace/styles.css:914` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.info-preview-lines` | `font-size` | `10px` | 裸值 | 审查 |
| 125 | `electron/workspace/styles.css:942` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.dict-term` | `font-size` | `14px` | 裸值 | 审查 |
| 126 | `electron/workspace/styles.css:943` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.dict-reading` | `font-size` | `9px` | 裸值 | 审查 |
| 127 | `electron/workspace/styles.css:944` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.dict-source` | `font-size` | `8px` | 裸值 | 审查 |
| 128 | `electron/workspace/styles.css:945` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.dict-meaning` | `font-size` | `10px` | 裸值 | 审查 |
| 129 | `electron/workspace/styles.css:946` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.dict-actions` | `font-size` | `8px` | 裸值 | 审查 |
| 130 | `electron/workspace/styles.css:947` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.rail-empty` | `font-size` | `10px` | 裸值 | 审查 |
| 131 | `electron/workspace/styles.css:950` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.empty-workspace` | `font-size` | `12px` | 裸值 | 审查 |
| 132 | `electron/workspace/styles.css:955` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.empty-workspace span` | `font-size` | `10px` | 裸值 | 审查 |
| 133 | `electron/workspace/styles.css:984` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-brand span` | `font-family` | `var(--font-brand)` | token | 审查 |
| 134 | `electron/workspace/styles.css:984` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-brand span` | `font-size` | `24px` | 裸值 | 审查 |
| 135 | `electron/workspace/styles.css:985` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-kicker` | `font-size` | `9px` | 裸值 | 审查 |
| 136 | `electron/workspace/styles.css:986` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-card h1` | `font-family` | `var(--font-brand)` | token | 审查 |
| 137 | `electron/workspace/styles.css:986` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-card h1` | `font-size` | `30px` | 裸值 | 审查 |
| 138 | `electron/workspace/styles.css:987` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-sub` | `font-size` | `12px` | 裸值 | 审查 |
| 139 | `electron/workspace/styles.css:988` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-hint` | `font-size` | `10px` | 裸值 | 审查 |
| 140 | `electron/workspace/styles.css:991` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-label` | `font-size` | `9px` | 裸值 | 审查 |
| 141 | `electron/workspace/styles.css:993` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.server-field input` | `font-size` | `12px` | 裸值 | 审查 |
| 142 | `electron/workspace/styles.css:1000` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.server-field button` | `font-size` | `12px` | 裸值 | 审查 |
| 143 | `electron/workspace/styles.css:1009` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.server-name-input` | `font-size` | `11px` | 裸值 | 审查 |
| 144 | `electron/workspace/styles.css:1014` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.server-remember` | `font-size` | `9px` | 裸值 | 审查 |
| 145 | `electron/workspace/styles.css:1020` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.quick-server-fill, .quick-server-remove` | `font-size` | `9px` | 裸值 | 审查 |
| 146 | `electron/workspace/styles.css:1025` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.quick-server-remove` | `font-size` | `11px` | 裸值 | 审查 |
| 147 | `electron/workspace/styles.css:1028` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-error` | `font-size` | `10px` | 裸值 | 审查 |
| 148 | `electron/workspace/styles.css:1030` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-link` | `font-size` | `10px` | 裸值 | 审查 |
| 149 | `electron/workspace/styles.css:1032` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-actions span` | `font-size` | `9px` | 裸值 | 审查 |
| 150 | `electron/workspace/styles.css:1033` | hits/detail/terms/qa (owner: workspace-hits, workspace-detail, workspace-tag) — right rail fixed skeleton | `.welcome-foot` | `font-size` | `9px` | 裸值 | 审查 |
| 151 | `electron/workspace/styles.css:1049` | settings/update (owner: workspace-update) — settings | `.settings-head h1` | `font-family` | `var(--font-brand)` | token | 审查 |
| 152 | `electron/workspace/styles.css:1049` | settings/update (owner: workspace-update) — settings | `.settings-head h1` | `font-size` | `25px` | 裸值 | 审查 |
| 153 | `electron/workspace/styles.css:1053` | settings/update (owner: workspace-update) — settings | `.setting-title` | `font-size` | `12px` | 裸值 | 审查 |
| 154 | `electron/workspace/styles.css:1054` | settings/update (owner: workspace-update) — settings | `.setting-note` | `font-size` | `9px` | 裸值 | 审查 |
| 155 | `electron/workspace/styles.css:1059` | settings/update (owner: workspace-update) — settings | `.settings-head > .text-btn, .overlay-head > .text-btn` | `font-size` | `10px` | 裸值 | 审查 |
| 156 | `electron/workspace/styles.css:1076` | settings/update (owner: workspace-update) — settings | `.segmented button` | `font-size` | `10px` | 裸值 | 审查 |
| 157 | `electron/workspace/styles.css:1083` | settings/update (owner: workspace-update) — settings | `.stepper span` | `font-family` | `var(--font-mono)` | token | 审查 |
| 158 | `electron/workspace/styles.css:1083` | settings/update (owner: workspace-update) — settings | `.stepper span` | `font-size` | `11px` | 裸值 | 审查 |
| 159 | `electron/workspace/styles.css:1084` | settings/update (owner: workspace-update) — settings | `.settings-foot` | `font-size` | `9px` | 裸值 | 审查 |
| 160 | `electron/workspace/styles.css:1089` | settings/update (owner: workspace-update) — settings | `/* status */ .statusbar` | `font-size` | `9px` | 裸值 | 审查 |
| 161 | `electron/workspace/styles.css:1098` | settings/update (owner: workspace-update) — settings | `.toast` | `font-size` | `11px` | 裸值 | 审查 |
| 162 | `electron/workspace/styles.css:1187` | settings/update (owner: workspace-update) — settings | `.concordance-status` | `font-size` | `12px` | 裸值 | 审查 |
| 163 | `electron/workspace/styles.css:1194` | settings/update (owner: workspace-update) — settings | `.concordance-item .ci-src` | `font-size` | `12px` | 裸值 | 审查 |
| 164 | `electron/workspace/styles.css:1196` | settings/update (owner: workspace-update) — settings | `.concordance-item .ci-meta` | `font-size` | `11px` | 裸值 | 审查 |
| 165 | `electron/workspace/styles.css:1197` | settings/update (owner: workspace-update) — settings | `.concordance-foot` | `font-size` | `11px` | 裸值 | 审查 |
| 166 | `electron/workspace/styles.css:1204` | settings/update (owner: workspace-update) — settings | `.help-grid div` | `font-size` | `12px` | 裸值 | 审查 |
| 167 | `electron/workspace/styles.css:1206` | settings/update (owner: workspace-update) — settings | `.overlay-foot` | `font-size` | `11px` | 裸值 | 审查 |
| 168 | `electron/workspace/styles.css:1211` | settings/update (owner: workspace-update) — settings | `/* memoQ tag capsules: readable in place, intentionally not ordinary text. */ .tag-pill` | `font-size` | `.92em` | 裸值 | 审查 |
| 169 | `electron/workspace/styles.css:1286` | settings/update (owner: workspace-update) — settings | `.qa-toggle` | `font-size` | `11px` | 裸值 | 审查 |
| 170 | `electron/workspace/styles.css:1295` | settings/update (owner: workspace-update) — settings | `.asset-form label` | `font-size` | `11px` | 裸值 | 审查 |
| 171 | `electron/workspace/styles.css:1307` | settings/update (owner: workspace-update) — settings | `.tag-rules-note` | `font-size` | `11px` | 裸值 | 审查 |
| 172 | `electron/workspace/styles.css:1308` | settings/update (owner: workspace-update) — settings | `.tag-rules-note code` | `font-family` | `var(--font-mono)` | token | 审查 |
| 173 | `electron/workspace/styles.css:1310` | settings/update (owner: workspace-update) — settings | `.tag-rules-grid label` | `font-size` | `11px` | 裸值 | 审查 |
| 174 | `electron/workspace/styles.css:1366` | settings/update (owner: workspace-update) — settings | `.asset-row .asset-del` | `font-size` | `12px` | 裸值 | 审查 |
| 175 | `electron/workspace/styles.css:1371` | settings/update (owner: workspace-update) — settings | `.assets-detail .asset-note` | `font-size` | `12px` | 裸值 | 审查 |
| 176 | `electron/workspace/styles.css:1411` | update (owner: workspace-update) — overlay/menu polish | `.ctx-speaker` | `font-family` | `var(--font-mono)` | token | 审查 |
| 177 | `electron/workspace/styles.css:1411` | update (owner: workspace-update) — overlay/menu polish | `.ctx-speaker` | `font-size` | `10px` | 裸值 | 审查 |
| 178 | `electron/workspace/styles.css:1419` | update (owner: workspace-update) — overlay/menu polish | `.ctx-item .ctx-tgt` | `font-size` | `11px` | 裸值 | 审查 |
| 179 | `electron/workspace/styles.css:1424` | update (owner: workspace-update) — overlay/menu polish | `.info-extras div` | `font-size` | `11px` | 裸值 | 审查 |
| 180 | `electron/workspace/styles.css:1439` | update (owner: workspace-update) — overlay/menu polish | `.ctx-tm-head` | `font-size` | `11px` | 裸值 | 审查 |
| 181 | `electron/workspace/styles.css:1440` | update (owner: workspace-update) — overlay/menu polish | `.ctx-tm-head b` | `font-size` | `10px` | 裸值 | 审查 |
| 182 | `electron/workspace/styles.css:1442` | update (owner: workspace-update) — overlay/menu polish | `.ctx-tm` | `font-size` | `11px` | 裸值 | 审查 |
| 183 | `electron/workspace/styles.css:1449` | update (owner: workspace-update) — overlay/menu polish | `.ctx-tm small` | `font-size` | `9px` | 裸值 | 审查 |
| 184 | `electron/workspace/styles.css:1463` | filter (owner: workspace-filter) — filter bar/status | `.filter-bar input[type="search"]` | `font-size` | `11px` | 裸值 | 审查 |
| 185 | `electron/workspace/styles.css:1477` | filter (owner: workspace-filter) — filter bar/status | `.tag-rule-builder select, .tag-rule-builder input[type="text"]` | `font-size` | `11px` | 裸值 | 审查 |
| 186 | `electron/workspace/styles.css:1484` | filter (owner: workspace-filter) — filter bar/status | `.rule-wild` | `font-size` | `10px` | 裸值 | 审查 |
| 187 | `electron/workspace/styles.css:1496` | filter (owner: workspace-filter) — filter bar/status | `.tag-rules-advanced summary` | `font-size` | `11px` | 裸值 | 审查 |
| 188 | `electron/workspace/styles.css:1502` | filter (owner: workspace-filter) — filter bar/status | `.term-form label` | `font-size` | `11px` | 裸值 | 审查 |
| 189 | `electron/workspace/styles.css:1504` | filter (owner: workspace-filter) — filter bar/status | `.term-form input, .term-form select` | `font-size` | `12px` | 裸值 | 审查 |
| 190 | `electron/workspace/styles.css:1509` | filter (owner: workspace-filter) — filter bar/status | `.term-status` | `font-size` | `11px` | 裸值 | 审查 |
| 191 | `electron/workspace/styles.css:1513` | filter (owner: workspace-filter) — filter bar/status | `.settings-check` | `font-size` | `12px` | 裸值 | 审查 |
| 192 | `electron/workspace/styles.css:1517` | filter (owner: workspace-filter) — filter bar/status | `.settings-inline` | `font-size` | `11px` | 裸值 | 审查 |
| 193 | `electron/workspace/styles.css:1526` | filter (owner: workspace-filter) — filter bar/status | `.filter-bar select` | `font-size` | `10px` | 裸值 | 审查 |
| 194 | `electron/workspace/styles.css:1532` | filter (owner: workspace-filter) — filter bar/status | `.hit-rate.ar` | `font-size` | `9px` | 裸值 | 审查 |
| 195 | `electron/workspace/styles.css:1555` | filter (owner: workspace-filter) — filter bar/status | `.assets-history button` | `font-size` | `10px` | 裸值 | 审查 |
| 196 | `electron/workspace/styles.css:1605` | hits (owner: workspace-hits) — hit context menu | `.tb-lang-role` | `font-size` | `8px` | 裸值 | 审查 |
| 197 | `electron/workspace/styles.css:1607` | hits (owner: workspace-hits) — hit context menu | `.tb-term` | `font-size` | `var(--detail-content-size)` | token | 审查 |
| 198 | `electron/workspace/styles.css:1608` | hits (owner: workspace-hits) — hit context menu | `.tb-def, .tb-example` | `font-size` | `var(--detail-content-size)` | token | 审查 |
| 199 | `electron/workspace/styles.css:1609` | hits (owner: workspace-hits) — hit context menu | `.tb-def b, .tb-example b` | `font-size` | `var(--ui-font-caption)` | token | 审查 |
| 200 | `electron/workspace/styles.css:1611` | hits (owner: workspace-hits) — hit context menu | `.tb-detail-loading` | `font-size` | `9px` | 裸值 | 审查 |
| 201 | `electron/workspace/styles.css:1613` | hits (owner: workspace-hits) — hit context menu | `.tb-detail-toggles .settings-check` | `font-size` | `10px` | 裸值 | 审查 |
| 202 | `electron/workspace/styles.css:1619` | hits (owner: workspace-hits) — hit context menu | `.qa-card .qa-toggle` | `font-size` | `11px` | 裸值 | 审查 |
| 203 | `electron/workspace/styles.css:1624` | hits (owner: workspace-hits) — hit context menu | `.background-controls label` | `font-size` | `10px` | 裸值 | 审查 |
| 204 | `electron/workspace/styles.css:1627` | hits (owner: workspace-hits) — hit context menu | `.background-controls select` | `font-size` | `10px` | 裸值 | 审查 |
| 205 | `electron/workspace/styles.css:1652` | hits (owner: workspace-hits) — hit context menu | `.confirm-title` | `font-size` | `16px` | 裸值 | 审查 |
| 206 | `electron/workspace/styles.css:1653` | hits (owner: workspace-hits) — hit context menu | `.confirm-body` | `font-size` | `12px` | 裸值 | 审查 |
| 207 | `electron/workspace/styles.css:1656` | hits (owner: workspace-hits) — hit context menu | `.task-picker-card .overlay-head h2` | `font-size` | `var(--ui-font-task-title)` | token | 审查 |
| 208 | `electron/workspace/styles.css:1657` | hits (owner: workspace-hits) — hit context menu | `.task-picker-status` | `font-size` | `var(--ui-font-task-status)` | token | 审查 |
| 209 | `electron/workspace/styles.css:1661` | hits (owner: workspace-hits) — hit context menu | `.task-project-head` | `font-family` | `var(--font-ui)` | token | 审查 |
| 210 | `electron/workspace/styles.css:1661` | hits (owner: workspace-hits) — hit context menu | `.task-project-head` | `font-size` | `var(--ui-font-task-sub)` | token | 审查 |
| 211 | `electron/workspace/styles.css:1668` | hits (owner: workspace-hits) — hit context menu | `.task-project-caret` | `font-size` | `calc(var(--ui-font-task-body) + 1px)` | token | 审查 |
| 212 | `electron/workspace/styles.css:1669` | hits (owner: workspace-hits) — hit context menu | `.task-project-head b` | `font-size` | `var(--ui-font-task-body)` | token | 审查 |
| 213 | `electron/workspace/styles.css:1670` | hits (owner: workspace-hits) — hit context menu | `.task-project-count` | `font-family` | `var(--font-ui)` | token | 审查 |
| 214 | `electron/workspace/styles.css:1670` | hits (owner: workspace-hits) — hit context menu | `.task-project-count` | `font-size` | `var(--ui-font-task-sub)` | token | 审查 |
| 215 | `electron/workspace/styles.css:1673` | hits (owner: workspace-hits) — hit context menu | `.task-project-pct` | `font-family` | `var(--font-ui)` | token | 审查 |
| 216 | `electron/workspace/styles.css:1673` | hits (owner: workspace-hits) — hit context menu | `.task-project-pct` | `font-size` | `var(--ui-font-task-pct)` | token | 审查 |
| 217 | `electron/workspace/styles.css:1684` | hits (owner: workspace-hits) — hit context menu | `.task-picker-main b` | `font-size` | `var(--ui-font-task-body)` | token | 审查 |
| 218 | `electron/workspace/styles.css:1685` | hits (owner: workspace-hits) — hit context menu | `.task-picker-main span` | `font-size` | `var(--ui-font-task-sub)` | token | 审查 |
| 219 | `electron/workspace/styles.css:1687` | hits (owner: workspace-hits) — hit context menu | `.task-role` | `font-family` | `var(--font-ui)` | token | 审查 |
| 220 | `electron/workspace/styles.css:1687` | hits (owner: workspace-hits) — hit context menu | `.task-role` | `font-size` | `var(--ui-font-task-badge)` | token | 审查 |
| 221 | `electron/workspace/styles.css:1692` | hits (owner: workspace-hits) — hit context menu | `.task-role-label` | `font-size` | `var(--ui-font-task-badge-strong)` | token | 审查 |
| 222 | `electron/workspace/styles.css:1695` | hits (owner: workspace-hits) — hit context menu | `.task-role-pct` | `font-size` | `var(--ui-font-task-badge-strong)` | token | 审查 |
| 223 | `electron/workspace/styles.css:1699` | hits (owner: workspace-hits) — hit context menu | `.task-picker-meta` | `font-family` | `var(--font-ui)` | token | 审查 |
| 224 | `electron/workspace/styles.css:1699` | hits (owner: workspace-hits) — hit context menu | `.task-picker-meta` | `font-size` | `var(--ui-font-task-meta)` | token | 审查 |
| 225 | `electron/workspace/styles.css:1700` | hits (owner: workspace-hits) — hit context menu | `.task-deadline` | `font-size` | `var(--ui-font-task-badge)` | token | 审查 |
| 226 | `electron/workspace/styles.css:1701` | hits (owner: workspace-hits) — hit context menu | `.task-picker-empty` | `font-size` | `var(--ui-font-task-body)` | token | 审查 |
| 227 | `electron/workspace/styles.css:1703` | hits (owner: workspace-hits) — hit context menu | `.task-picker-foot span` | `font-size` | `var(--ui-font-task-sub)` | token | 审查 |
| 228 | `electron/workspace/styles.css:1709` | hits (owner: workspace-hits) — hit context menu | `.switch-doc-remember` | `font-size` | `11px` | 裸值 | 审查 |
| 229 | `electron/workspace/styles.css:1724` | draft-restore (owner: workspace-persistence) — 草稿恢复三态对话框（E298） | `.draft-restore-hint` | `font-size` | `12px` | 裸值 | 审查 |
| 230 | `electron/workspace/styles.css:1755` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tm-diff-head b` | `font-size` | `10px` | 裸值 | 审查 |
| 231 | `electron/workspace/styles.css:1756` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tm-diff-head span` | `font-size` | `8px` | 裸值 | 审查 |
| 232 | `electron/workspace/styles.css:1757` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.diff-line` | `font-size` | `9.5px` | 裸值 | 审查 |
| 233 | `electron/workspace/styles.css:1762` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.diff-legend` | `font-size` | `8px` | 裸值 | 审查 |
| 234 | `electron/workspace/styles.css:1770` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.update-copy` | `font-size` | `13px` | 裸值 | 审查 |
| 235 | `electron/workspace/styles.css:1771` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.update-notes` | `font-size` | `10px` | 裸值 | 审查 |
| 236 | `electron/workspace/styles.css:1773` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.update-progress > div:first-child` | `font-size` | `10px` | 裸值 | 审查 |
| 237 | `electron/workspace/styles.css:1784` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tour-card` | `font-family` | `var(--font-ui)` | token | 审查 |
| 238 | `electron/workspace/styles.css:1804` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tour-chapter span` | `font-size` | `9px` | 裸值 | 审查 |
| 239 | `electron/workspace/styles.css:1806` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tour-card.is-simple h2` | `font-size` | `24px` | 裸值 | 审查 |
| 240 | `electron/workspace/styles.css:1820` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tour-features b` | `font-size` | `11.5px` | 裸值 | 审查 |
| 241 | `electron/workspace/styles.css:1833` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tour-actions .text-btn, .tour-actions .primary-btn` | `font-family` | `var(--font-ui)` | token | 审查 |
| 242 | `electron/workspace/styles.css:1839` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tag-profile-status` | `font-size` | `11px` | 裸值 | 审查 |
| 243 | `electron/workspace/styles.css:1844` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tag-profile-row .tag-profile-meta` | `font-size` | `10px` | 裸值 | 审查 |
| 244 | `electron/workspace/styles.css:1849` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tag-profile-scope` | `font-size` | `11px` | 裸值 | 审查 |
| 245 | `electron/workspace/styles.css:1855` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.tag-profile-form-grid label` | `font-size` | `11px` | 裸值 | 审查 |
| 246 | `electron/workspace/styles.css:2057` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.filter-popover-head b` | `font-size` | `12px` | 裸值 | 审查 |
| 247 | `electron/workspace/styles.css:2071` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.filter-popover-actions .text-btn` | `font-size` | `10px` | 裸值 | 审查 |
| 248 | `electron/workspace/styles.css:2073` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.filter-hint` | `font-size` | `9px` | 裸值 | 审查 |
| 249 | `electron/workspace/styles.css:2074` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.filter-popover-foot .primary-btn` | `font-size` | `10px` | 裸值 | 审查 |
| 250 | `electron/workspace/styles.css:2087` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.jump-pop-head .eyebrow` | `font-size` | `8px` | 裸值 | 审查 |
| 251 | `electron/workspace/styles.css:2092` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.jump-pop-current` | `font-size` | `9px` | 裸值 | 审查 |
| 252 | `electron/workspace/styles.css:2093` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.jump-pop-current b` | `font-family` | `var(--font-mono)` | token |  |
| 253 | `electron/workspace/styles.css:2098` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.jump-pop-row .primary-btn` | `font-size` | `10px` | 裸值 | 审查 |
| 254 | `electron/workspace/styles.css:2099` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.jump-pop-hint` | `font-size` | `9px` | 裸值 | 审查 |
| 255 | `electron/workspace/styles.css:2100` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.jump-pop-hint kbd` | `font-family` | `var(--font-mono)` | token | 审查 |
| 256 | `electron/workspace/styles.css:2120` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.settings-section-head .eyebrow` | `font-size` | `8px` | 裸值 | 审查 |
| 257 | `electron/workspace/styles.css:2121` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.settings-section-head h2` | `font-family` | `var(--font-brand)` | token | 审查 |
| 258 | `electron/workspace/styles.css:2121` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.settings-section-head h2` | `font-size` | `24px` | 裸值 | 审查 |
| 259 | `electron/workspace/styles.css:2122` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.settings-section-head p` | `font-size` | `9px` | 裸值 | 审查 |
| 260 | `electron/workspace/styles.css:2126` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.setting-save-state` | `font-size` | `9px` | 裸值 | 审查 |
| 261 | `electron/workspace/styles.css:2129` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.settings-field-grid label` | `font-size` | `10px` | 裸值 | 审查 |
| 262 | `electron/workspace/styles.css:2133` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.setting-panel-note` | `font-size` | `9px` | 裸值 | 审查 |
| 263 | `electron/workspace/styles.css:2160` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.jump-trigger kbd` | `font-size` | `10px` | 裸值 | 审查 |
| 264 | `electron/workspace/styles.css:2163` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.settings-compare-label` | `font-size` | `10px` | 裸值 | 审查 |
| 265 | `electron/workspace/styles.css:2169` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.concordance-query-line` | `font-size` | `10px` | 裸值 | 审查 |
| 266 | `electron/workspace/styles.css:2177` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.concordance-search .concordance-run` | `font-size` | `10px` | 裸值 | 审查 |
| 267 | `electron/workspace/styles.css:2178` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.concordance-status` | `font-size` | `10px` | 裸值 | 审查 |
| 268 | `electron/workspace/styles.css:2181` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.concordance-list-head` | `font-size` | `9px` | 裸值 | 审查 |
| 269 | `electron/workspace/styles.css:2190` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.concordance-result .cr-src` | `font-size` | `10px` | 裸值 | 审查 |
| 270 | `electron/workspace/styles.css:2191` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.concordance-result .cr-tgt` | `font-size` | `11px` | 裸值 | 审查 |
| 271 | `electron/workspace/styles.css:2192` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.concordance-result .cr-meta` | `font-size` | `9px` | 裸值 | 审查 |
| 272 | `electron/workspace/styles.css:2194` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.cd-top` | `font-size` | `10.5px` | 裸值 | 审查 |
| 273 | `electron/workspace/styles.css:2200` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.cd-meta-grid > div` | `font-size` | `10.5px` | 裸值 | 审查 |
| 274 | `electron/workspace/styles.css:2201` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.cd-meta-grid span` | `font-family` | `var(--font-ui)` | token |  |
| 275 | `electron/workspace/styles.css:2205` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.cd-block-head b` | `font-size` | `10px` | 裸值 | 审查 |
| 276 | `electron/workspace/styles.css:2206` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.cd-block-head span` | `font-size` | `9.5px` | 裸值 | 审查 |
| 277 | `electron/workspace/styles.css:2207` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.cd-copy` | `font-size` | `13px` | 裸值 | 审查 |
| 278 | `electron/workspace/styles.css:2210` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.cd-meta` | `font-size` | `10.5px` | 裸值 | 审查 |
| 279 | `electron/workspace/styles.css:2213` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.cd-actions button, .concordance-foot button` | `font-size` | `10px` | 裸值 | 审查 |
| 280 | `electron/workspace/styles.css:2214` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.concordance-foot` | `font-size` | `9px` | 裸值 | 审查 |
| 281 | `electron/workspace/styles.css:2312` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.similar-drag-handle` | `font-size` | `12px` | 裸值 | 审查 |
| 282 | `electron/workspace/styles.css:2314` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.similar-drawer-head h2` | `font-size` | `15px` | 裸值 | 审查 |
| 283 | `electron/workspace/styles.css:2315` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.similar-drawer-head h2 b` | `font-size` | `9px` | 裸值 | 审查 |
| 284 | `electron/workspace/styles.css:2317` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.similar-head-actions .text-btn` | `font-size` | `9px` | 裸值 | 审查 |
| 285 | `electron/workspace/styles.css:2333` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.similar-scan-status` | `font-size` | `11px` | 裸值 | 审查 |
| 286 | `electron/workspace/styles.css:2401` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.rail .section-head` | `font-size` | `9.5px` | 裸值 | 审查 |
| 287 | `electron/workspace/styles.css:2407` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.rail .qa-msg` | `font-size` | `9.5px` | 裸值 | 审查 |
| 288 | `electron/workspace/styles.css:2460` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `/* Comfortable UI size: chrome and reading surfaces grow, editor text stays controlled by --editor-fs. List row height stays fixed to protect virtual scroll. */ body.ui-font-comfortable` | `font-size` | `15px` | 裸值 | 审查 |
| 289 | `electron/workspace/styles.css:2475` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .crumb, body.ui-font-comfortable .command span` | `font-size` | `13px` | 裸值 | 审查 |
| 290 | `electron/workspace/styles.css:2477` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .conn, body.ui-font-comfortable .more-menu button, body.ui-font-comfortable .eyebrow` | `font-size` | `10px` | 裸值 | 审查 |
| 291 | `electron/workspace/styles.css:2480` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .panel-head h2, body.ui-font-comfortable .rail-head h2` | `font-size` | `17px` | 裸值 | 审查 |
| 292 | `electron/workspace/styles.css:2482` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .section-head, body.ui-font-comfortable .section-note, body.ui-font-comfortable .severity-summary, body.ui-font-comfortable .mini-filter` | `font-size` | `10px` | 裸值 | 审查 |
| 293 | `electron/workspace/styles.css:2486` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .qa-rule` | `font-size` | `11px` | 裸值 | 审查 |
| 294 | `electron/workspace/styles.css:2487` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .qa-msg, body.ui-font-comfortable .qa-line, body.ui-font-comfortable .hit-src` | `font-size` | `11.5px` | 裸值 | 审查 |
| 295 | `electron/workspace/styles.css:2490` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .hit-tgt` | `font-size` | `12.5px` | 裸值 | 审查 |
| 296 | `electron/workspace/styles.css:2491` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .hit-tb, body.ui-font-comfortable .hit-rate` | `font-size` | `10.5px` | 裸值 | 审查 |
| 297 | `electron/workspace/styles.css:2493` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .hit-detail` | `font-size` | `12.5px` | 裸值 | 审查 |
| 298 | `electron/workspace/styles.css:2494` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .hit-detail.expanded` | `font-size` | `13.5px` | 裸值 | 审查 |
| 299 | `electron/workspace/styles.css:2495` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .detail-title` | `font-size` | `13.5px` | 裸值 | 审查 |
| 300 | `electron/workspace/styles.css:2496` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .count` | `font-size` | `12px` | 裸值 | 审查 |
| 301 | `electron/workspace/styles.css:2497` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .detail-meta, body.ui-font-comfortable .detail-segments span` | `font-size` | `12px` | 裸值 | 审查 |
| 302 | `electron/workspace/styles.css:2499` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .detail-actions` | `font-size` | `11px` | 裸值 | 审查 |
| 303 | `electron/workspace/styles.css:2500` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .detail-segments p, body.ui-font-comfortable .tm-detail-text, body.ui-font-comfortable .tm-inline-diff, body.ui-font-comfortable .tb-term, body.ui-font-comfortable .tb-def, body.ui-font-comfortable .tb-example` | `font-size` | `var(--detail-content-size)` | token | 审查 |
| 304 | `electron/workspace/styles.css:2506` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .context-rows span, body.ui-font-comfortable .context-rows b` | `font-size` | `11px` | 裸值 | 审查 |
| 305 | `electron/workspace/styles.css:2508` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .context-rows small` | `font-size` | `10px` | 裸值 | 审查 |
| 306 | `electron/workspace/styles.css:2509` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .info-extras span, body.ui-font-comfortable .info-preview-lines span` | `font-size` | `11px` | 裸值 | 审查 |
| 307 | `electron/workspace/styles.css:2511` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .info-extras b, body.ui-font-comfortable .info-preview-lines b` | `font-size` | `12px` | 裸值 | 审查 |
| 308 | `electron/workspace/styles.css:2513` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .editor-meta, body.ui-font-comfortable .editor-stat, body.ui-font-comfortable .limit-chip` | `font-size` | `12.5px` | 裸值 | 审查 |
| 309 | `electron/workspace/styles.css:2516` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .col-label, body.ui-font-comfortable .col-hint` | `font-size` | `11px` | 裸值 | 审查 |
| 310 | `electron/workspace/styles.css:2518` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .jump-trigger` | `font-size` | `12.5px` | 裸值 | 审查 |
| 311 | `electron/workspace/styles.css:2519` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .jump-trigger kbd` | `font-size` | `11px` | 裸值 | 审查 |
| 312 | `electron/workspace/styles.css:2520` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .editor-foot` | `font-size` | `11.5px` | 裸值 | 审查 |
| 313 | `electron/workspace/styles.css:2521` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .setting-title` | `font-size` | `13px` | 裸值 | 审查 |
| 314 | `electron/workspace/styles.css:2522` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .setting-note, body.ui-font-comfortable .settings-foot, body.ui-font-comfortable .settings-section-head p` | `font-size` | `11px` | 裸值 | 审查 |
| 315 | `electron/workspace/styles.css:2525` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .settings-nav button, body.ui-font-comfortable .settings-select, body.ui-font-comfortable .settings-text, body.ui-font-comfortable .settings-check` | `font-size` | `12px` | 裸值 | 审查 |
| 316 | `electron/workspace/styles.css:2529` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .settings-version` | `font-size` | `11.5px` | 裸值 | 审查 |
| 317 | `electron/workspace/styles.css:2530` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .cd-top, body.ui-font-comfortable .cd-meta-grid, body.ui-font-comfortable .cd-meta` | `font-size` | `11.5px` | 裸值 | 审查 |
| 318 | `electron/workspace/styles.css:2533` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .cd-file` | `font-size` | `12px` | 裸值 | 审查 |
| 319 | `electron/workspace/styles.css:2534` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .cd-copy` | `font-size` | `14px` | 裸值 | 审查 |
| 320 | `electron/workspace/styles.css:2535` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .cd-block-head b` | `font-size` | `11px` | 裸值 | 审查 |
| 321 | `electron/workspace/styles.css:2538` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .seg-src` | `font-size` | `12px` | 裸值 | 审查 |
| 322 | `electron/workspace/styles.css:2539` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .seg-tgt` | `font-size` | `13px` | 裸值 | 审查 |
| 323 | `electron/workspace/styles.css:2540` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .seg-no` | `font-size` | `10.5px` | 裸值 | 审查 |
| 324 | `electron/workspace/styles.css:2541` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .badge` | `font-size` | `10px` | 裸值 | 审查 |
| 325 | `electron/workspace/styles.css:2542` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `body.ui-font-comfortable .seg-foot, body.ui-font-comfortable .seg-rate` | `font-size` | `10px` | 裸值 | 审查 |
| 326 | `electron/workspace/styles.css:2603` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.info-promoted .info-extras span, .info-promoted .info-preview-lines span` | `font-size` | `10px` | 裸值 | 审查 |
| 327 | `electron/workspace/styles.css:2607` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.info-promoted .info-extras b, .info-promoted .info-preview-lines b` | `font-size` | `11px` | 裸值 | 审查 |
| 328 | `electron/workspace/styles.css:2623` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.context-rail .speaker-chip` | `font-size` | `9px` | 裸值 | 审查 |
| 329 | `electron/workspace/styles.css:2631` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.context-rows span` | `font-size` | `10px` | 裸值 | 审查 |
| 330 | `electron/workspace/styles.css:2632` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.context-rows b` | `font-size` | `10px` | 裸值 | 审查 |
| 331 | `electron/workspace/styles.css:2636` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.context-rows small` | `font-size` | `9px` | 裸值 | 审查 |
| 332 | `electron/workspace/styles.css:2696` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.editor-loading` | `font-size` | `12px` | 裸值 | 审查 |
| 333 | `electron/workspace/styles.css:2806` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.home-update` | `font-size` | `10px` | 裸值 | 审查 |
| 334 | `electron/workspace/styles.css:2808` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.home-foot` | `font-size` | `9px` | 裸值 | 审查 |
| 335 | `electron/workspace/styles.css:2817` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.empty-state b` | `font-size` | `12px` | 裸值 | 审查 |
| 336 | `electron/workspace/styles.css:2818` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.empty-state span` | `font-size` | `10px` | 裸值 | 审查 |
| 337 | `electron/workspace/styles.css:2820` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.empty-actions .primary-btn, .empty-actions .ghost-btn, .empty-actions .text-btn` | `font-family` | `var(--font-ui)` | token | 审查 |
| 338 | `electron/workspace/styles.css:2820` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `.empty-actions .primary-btn, .empty-actions .ghost-btn, .empty-actions .text-btn` | `font-size` | `10px` | 裸值 | 审查 |
| 339 | `electron/workspace/styles.css:2909` | tag/terms (owner: workspace-tag) — TB terms highlighted in source and target | `/* Mapped style tags become a thin editable seam; hover/focus reveals the full label so the editor can stay equal to the preview without losing the token. Unmapped tags keep the normal F3-B chip. */ .tag-pill.f3-tag.f3-mapped` | `font-size` | `0` | 裸值 | 审查 |
| 340 | `electron/workspace/styles.css:2956` | inline-assist | `.inline-assist-text` | `font-family` | `var(--font-tgt, var(--font-ui))` | token | 审查 |
| 341 | `electron/workspace/styles.css:2956` | inline-assist | `.inline-assist-text` | `font-size` | `var(--editor-fs, 16px)` | token | 审查 |
| 342 | `electron/workspace/styles.css:2963` | inline-assist | `.inline-assist-meta` | `font-family` | `var(--font-ui)` | token | 审查 |
| 343 | `electron/workspace/styles.css:2963` | inline-assist | `.inline-assist-meta` | `font-size` | `10px` | 裸值 | 审查 |
| 344 | `electron/tabstrip/index.html:35` | unassigned | `.tab-close` | `font-size` | `13px` | 裸值 | 审查 |
| 345 | `electron/tabstrip/index.html:40` | unassigned | `.back` | `font-size` | `11px` | 裸值 | 审查 |
| 346 | `electron/tabstrip/index.html:46` | unassigned | `.add` | `font-size` | `16px` | 裸值 | 审查 |
