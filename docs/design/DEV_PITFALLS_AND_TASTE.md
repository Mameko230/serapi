# Serapi 开发坑位与审美规范

> 这份文档总结本仓库开发过程中真实踩过、且容易再次踩到的坑，以及用户偏好的视觉与交互方向。
>
> 它不替代 [MUST_DO.md](../MUST_DO.md)、[P0_GUARD_INDEX.md](../P0_GUARD_INDEX.md)、[桌面端UI规范.md](../archive/1.x-pyqt/DESKTOP_UI_SPEC.md) 和 [AGENT_CHECKLIST.md](../AGENT_CHECKLIST.md)，而是给接手者一份“先知道哪里会翻车”的索引。
>
> 真实 URL、项目/文档 GUID、账号、正文、注释和客户信息一律不得写入本文档、截图或测试 fixture。

---

## 0. 一句话总结

Serapi 的难点通常不在“功能能不能写出来”，而在：

1. **写回不能错行、不能假保存、不能丢内容；**
2. **Tag 是语义对象，不是装饰文字；**
3. **虚拟列表、模糊、动画很容易制造“看起来能用、手感很糟”的问题；**
4. **发布链路和更新链路比代码更容易出事故；**
5. **用户要的是克制、精确、优雅的桌面工具感，不是彩色 Demo。**

---

## 1. 发布与更新链路的坑

### 1.1 Windows 只发 Setup，不要 portable

**背景**

- 2.2.0 起只发布 `Serapi-Setup-*.exe`；
- 不再构建 portable；
- 不再内置常用词库；Tomoshi 全量日中词典作为安装器可选组件复制到 `%USERPROFILE%\.serapi\dictionaries\tomoshi`（全新安装页或应用内更新页明确勾选才安装，默认不勾选；旧版/静默更新不自动安装；已安装时跳过）；不把词典放进 `resources/sidecar/dictionaries`，也不把词典资源随包放进 `resources/dictionaries`。

**踩过的坑**

- portable 版本存在启动/安装体验问题；
- 打包体积受词典影响很大；
- 如果 install 页面还引用词典或 portable，发布检查会失败。

**规则**

- `electron/package.json` 的 `win.target` 只留 `nsis`；
- Release 资产只允许一个 Setup；
- 更新检查只匹配 `Serapi-Setup-*.exe`；
- 不要重新加回 portable，除非用户明确要求并重新评审。

### 1.2 Release body 是机器协议，不只是给人看的

**踩过的坑**

- CI 会往 Release body 追加机器可读行：

  ```text
  installer: Serapi-Setup-x.y.z.exe  <size> bytes  SHA256 <hash>
  ```

- 旧流程曾用人工整理的 release notes 覆盖 body，把这行删了；
- 旧客户端的 Atom 更新检查只认这行，于是显示“当前版本缺少可校验的安装包”；
- 用 PowerShell 临时文件同步 body 时又把 UTF-8 写坏，GitHub 页面出现乱码。

**规则**

- Release body 现在由 `scripts/release_notes.py` 从 `docs/release-evidence.json` 和构建出的 Setup 生成；改摘要去改 evidence 的 `notes` 并重跑，不手改最终 body；
- 紧急情况下人工编辑 body 也必须保留 `installer:` 机器行，且事后把修正回收进 evidence/生成器；
- 写入 GitHub Release body 时使用 UTF-8（推荐 Node 直接读写或 `gh --notes-file` 指向已确认 UTF-8 的文档）；
- 不要把 PowerShell 的显示编码当成文件编码；
- 更新器现已支持 Atom 缺 checksum 时回退 GitHub API asset digest，但**不要因此故意删除机器行**。

### 1.3 force push 同一个版本 tag 会改变资产 hash

**踩过的坑**

- 为了修 release notes，把 `v2.2.0` 强制指向新提交并重跑 CI；
- 新构建的 Setup 变了大小和 SHA256；
- 如果文档、Release body、旧下载页还写旧 hash，就会产生“同一个 2.2.0 两个包”的混乱。

**规则**

- force tag 后必须重新下载/核对资产，并同步：
  - `docs/RELEASE_x.y.z.md`
  - GitHub Release body
  - 更新说明中的 size/SHA256
- 已发布版本的 hash 变更要在交接文档里写清楚；
- 不要把“重新构建”当成“内容没变”。

### 1.4 更新检查限流：Atom 优先，镜像不是 API 的解药

**事实**

- `releases.atom` 是检查更新的首选；
- 只有 Atom 缺可校验资产时，才请求 `api.github.com`；
- 未认证 GitHub API 约 60 次/小时/IP；
- `ghproxy.net` / `gh-proxy.com` 只参与**安装包下载**，不参与 API 请求。

**规则**

- 不要把镜像当成“限流修复”；
- 正常路径尽量不触发 API；
- 如需进一步降频，加缓存 / ETag，并保证手动检查仍能强制刷新；
- 下载失败时多源重试，但不要声称镜像一定可用。

### 1.5 目前没有断点续传

- 下载器没有 `Range` / `If-Range`；
- 失败会删除 `.part`，换源从 0 开始；
- 网络切换会整包重下。

这是已知限制。要做断点续传时，必须同时处理：

- `206` 追加 / `200` 重下；
- ETag / Last-Modified；
- 校验前从最终文件重算 SHA256；
- 镜像可能不支持 Range。

### 1.6 不要把“本地构建成功”说成“真机安装成功”

**规则**

- 没有在干净 Windows 环境安装过 Setup，就只能写“已构建，待真机验证”；
- 发布前检查可参考 [RELEASE_CHECKLIST.md](../RELEASE_CHECKLIST.md)；
- 真机冒烟结果必须写进 [SMOKE_RESULTS.md](../SMOKE_RESULTS.md)。

---

## 2. Tag / TM 语义的坑

### 2.1 Tag 是原子对象，不能拆分

**踩过的坑**

- 曾考虑按文本选区切 Tag、自动补全开/闭 Tag、遇到不完整就拒绝插入；
- 这会替用户做决定，破坏“选中什么就插入什么”的手感。

**规则**

- Tag 在 UI 里是一个图形/原子 token；
- 选区覆盖到它，就整个写入；没覆盖就不写；
- 不自动扩选、不自动补闭标签、不因为“看起来不合法”直接拒绝；
- 合法性交给 memoQ 的 tag 校验；
- 多行只是按换行 token 拆行，不是重新解释 Tag 语义。

### 2.2 原文没有的 Tag，不要凭 TM 写入

**规则**

- 当前原文存在同类/同空值 Tag，才把 TM 的该 Tag 写入译文；
- 原文没有，就不写入；
- 多行 newline tag 不要求与原文逐行位置对齐；重点是同类型/同空值关系成立。

### 2.3 换行 Tag 要守 P0-06

- 对齐原文的空目标行不得生成尾部换行 Tag；
- 插入、拆分、覆盖都要保持“不丢不多”；
- 涉及换行 Tag 的改动必须补离线 token 守卫，并在 [SMOKE.md](../SMOKE.md) 留真机步骤。

### 2.4 术语高亮必须分侧

**踩过的坑**

- 日文原文 `山大王` → 中文译文 `山老大`；
- 在译文里输入 `山大王` 时错误命中原文术语，造成假高亮。

**规则**

- 原文侧只用 `hit.src`；
- 译文侧只用 `hit.tgt`；
- 不要把整条 hit 的 tag 池混用到两侧；
- 对应守卫在 `electron/tests/workspace-contract.js`。

### 2.5 高亮更新要稳定，不要整页 rebuild

**踩过的坑**

- 每次输入重建 Highlight 和全部 Range，造成光标/高亮抖动；
- 段列表也参与术语高亮，进一步放大抖动。

**规则**

- 使用稳定的 Highlight 对象；
- 只更新当前编辑 root；
- range 没变化时不要重复 set；
- 段列表不参与术语高亮；
- 方向、增量、缓存三者要一起验证。

### 2.6 Tag 展示不能隐藏闭合身份

**踩过的坑**

- 只显示 `/`、隐藏闭合 Tag、或让原文/译文使用两套渲染；
- 多层嵌套时用户无法判断闭合的是哪个 Tag；
- 原文不显示 Tag、译文突然冒出一堆 `</size>` / `{/align}`，视觉割裂。

**规则**

- 闭合 Tag 保留完整名称；
- 同一对开/闭 Tag 共用颜色/色轨；
- 嵌套深度用刻度/层级表达，不隐藏身份；
- 原文和译文使用同一套 token renderer；
- 只有真正的换行 Tag 用 `↵`。

---

## 3. 段列表与编辑器的坑

### 3.1 虚拟列表的 `nearest` 不能当成 `start`

**踩过的坑**

- 虚拟分支把所有非 `center` 的滚动模式都按“顶部对齐”处理；
- 方向键/点击切段时，滚动条强行把新选中行顶到列表顶部。

**规则**

- `nearest` 先判断目标行是否完整可见；
- 可见则**不改变 scrollTop**；
- 不可见才做最小滚动；
- `start` / `end` / `center` 各自独立；
- 不能用固定行高，必须用 `segRowHeight()` 和当前布局 offsets。

### 3.2 虚拟行的 hover transition 会造成抽搐

**踩过的坑**

- 滚动时虚拟列表替换行 DOM；
- `.seg` 上残留 background transition，鼠标不动也会在落点行重播 hover；
- 视觉上像是高亮“闪到鼠标不在的位置”。

**规则**

- 段列表 hover 反馈即时，不加 background transition；
- 删样式时检查是否有**后置同名规则**覆盖（本项目的 transition 就曾被后置 `.seg` 规则重新加回）；
- 不要为了“顺滑”给虚拟行加会重播的过渡。

### 3.3 列表重绘不要抢滚动锚点

- 重绘前记录 `scrollTop` 和 anchor row；
- 重绘后恢复 anchor，而不是恢复一个绝对 index；
- 背景加载不能改变当前选中行/焦点；
- 编辑器正常编辑时，后台块加载不应重新渲染编辑器、抢 caret。

### 3.4 大面板不要叠实时 backdrop blur

**实测**

- 任务弹窗全屏 overlay blur：约 105ms/frame；
- 去掉后：约 14ms/frame；
- Ctrl+K 多层弹窗：约 125ms/frame；
- 去掉后：约 10ms/frame；
- 只给卡片加 blur 的差异很小，但全屏层代价很高。

**规则**

- 大窗口/遮罩使用静态羽化或静态 Acrylic；
- 玻璃只放在小面积 Tag、按钮、局部浮层；
- 编辑框不要给每颗 Tag 都开 `backdrop-filter`；
- 优先用半透明底、内侧高光、轻阴影模拟玻璃；
- 需要真实模糊时，只给 hover/焦点或少量详情 Tag。

### 3.5 A/B 测试会被运行时注入样式污染

**踩过的坑**

- dev 环境通过 `%TEMP%\reload_workspace.js` 注入了 `#perf-no-effects` 运行时样式；
- 第一次 A/B 结论被污染，误以为 blur 没影响；
- 干净 reload 后才发现真实差异。

**规则**

- 性能 A/B 前确认没有运行时注入样式/旧 DOM；
- 用干净 reload；
- 记录原始帧时间和测试条件；
- 不要只凭一次主观感受下结论。

---

## 4. 写回、状态与 P0 的坑

### 4.1 所有写回/确认动作绑定同一个 rowId

- 不能回退到旧 active view；
- 不能写到相邻行；
- 保存与确认必须使用同一个 rowId；
- 服务器未确认成功前，不能显示“已保存/已确认”。

### 4.2 没编辑就不要改状态

- 打开、滚动、刷新不能把已确认段变成“已编辑”；
- 是否有真实编辑由 token 差异决定，不由视觉 dirty 决定；
- 写回失败必须保留本地内容。

### 4.3 TM/TB 修改后必须失效缓存

- 前端 hits cache 和 Engine raw hits cache 都要失效；
- 下一次切换段或插入前要强制重读；
- 不能显示或插入旧命中。

### 4.4 隐私是红线

- 真实 URL、项目/文档 GUID、项目名、账号、正文、注释不得进入：
  - commit / log / 截图 / fixture / 测试输出
- 合成 fixture 必须标 `synthetic: true`；
- 测试失败时不要把真实响应体整段打印。

---

## 5. 测试与交接的坑

### 5.1 每个真实 bug 都要有守卫

至少留一个：

- 离线测试或 Electron contract；
- 不能离线验证的，写进 [SMOKE.md](../SMOKE.md) 并登记 [BUGS.md](../BUGS.md) / [FEATURE_GUARD_INDEX.md](../FEATURE_GUARD_INDEX.md)。

没有真机结果时只能写“已实现，待真机验证”，不能写“已修复”。

### 5.2 提交前测试

```powershell
python tests/run_all.py --full
```

并在 `electron/` 跑全部 contracts。清单以 `electron/package.json` 的 `test` / workflow 为准，不在本文手抄数量。

### 5.3 交接文档的记录方式

- 先写**当前状态**，再写待办；
- 区分“已发布”“已实现待验证”“只是方案”；
- 写清楚未提交文件；
- 写清楚 tag 指向、asset hash、Release body 是否修过；
- 不要把设计稿写成已实现。

---

## 6. 审美规范（用户偏好）

### 6.1 总体方向

用户偏好的关键词：

- 优雅、高级、克制；
- 精确的桌面工具感；
- “less noise”：颜色是索引，不是装饰；
- 精致但不繁琐，信息密度高但不挤；
- 不把风格限定在玻璃 / Figma / Apple；最终选择是 F3-B Highlighter。

不喜欢：

- 彩虹色 Tag、霓虹、过多高饱和渐变；
- 每个元素都描边、都发光；
- 廉价 AI 感、emoji 当图标；
- 全屏实时模糊导致卡顿；
- 为了“好看”牺牲可读性、键盘操作和滚动性能。

### 6.2 Tag 的具体审美

最终选择是 **F3-B Highlighter / scrim-only**（设计稿，尚未全部接入）：

- Tag 默认是中性 marker，不预先分配颜色；
- 深墨字 + 16–22% marker wash + 2px 下划线 + 配对点；
- hover / Tab / click 只给当前一对一个强调色；
- 单独闭合 Tag 只点亮自身，不强行配对；
- 闭合 Tag 保留完整名称：`</size>`、`{/align}`、`{/font}`；
- 嵌套深度用 1/2/3 根中性细竖线，不靠隐藏或 `/` 代替；
- 只有真正的换行 Tag 使用 `↵`；
- 编辑器依赖现有羽化 scrim，不默认加 88% 纸底；
- 支持 `prefers-reduced-motion`，focus ring 可见；
- 颜色不是唯一信息载体，完整名称、下划线和深度线都要保留。

### 6.3 编辑框里的 Tag

- 与 TM 详情共用同一套 token 语言；
- 编辑框用 compact 模式：更小、更轻、少显示值；
- 闭 Tag 仍保留完整身份；
- 不改变 token 数据、光标、选区；
- 不给每颗 Tag 都加实时 blur；
- 不在输入时制造高亮/布局抖动。

### 6.4 玻璃边界

- 大背景可以有一层静态 Acrylic；
- 大卡片/编辑区保持薄透、清晰的静态层级；
- 玻璃集中在 Tag、按钮、局部小表面；
- 不要“半透明面板里再套半透明面板”；
- 可读性优先于透明感。

### 6.5 动效

- 动效服务于空间连续性，不服务于炫技；
- 会制造抽搐、强迫滚动、闪烁的局部动画，宁可删掉；
- 默认过渡 150–250ms，遵循 `prefers-reduced-motion`；
- 不改变布局边界来做 hover/press；
- 虚拟列表不要用会重播的进入动画。

### 6.6 字体与颜色

- 字体族/字号/字重优先走 token：`--font-ui` / `--font-brand` / `--font-mono`；
- 编辑器使用 `--font-src` / `--font-tgt`；
- 不硬编码字体族；
- 颜色使用语义 token，不把状态色当装饰色；
- 状态色保持稳定：未编辑、已编辑、已确认、R1、R2、拒绝、锁定、超限不能混用；
- 浅色背景上正文保持深色高对比，不用白色补丁解决对比度。

---

## 7. 设计状态历史快照（2026-12-03，仅追溯）

> 本节是当时快照，可能已过时；当前实现以 [UI_TAG_SPEC.md](UI_TAG_SPEC.md) 为准。

- F3-B 最终预览：
  - [option-f3-scrim-only.html](../archive/design-iterations/tag-design-options/option-f3-scrim-only.html)
  - [option-f3-scrim-only.png](../archive/design-iterations/tag-design-options/option-f3-scrim-only.png)
  - [纸底 vs scrim 对比](../archive/design-iterations/tag-design-options/option-f3-scrim-comparison.png)
- F3-B 展示当时已接入编辑器和 TM 详情；历史快照中的“片段插入待做”已过时，现状见 `UI_TAG_SPEC.md`。规范见 [UI_TAG_SPEC.md](UI_TAG_SPEC.md)。
- UI UX Pro Max skill 已安装到仓库的 `.agents/skills/`，当前会话可加载；是否提交该目录由用户决定。
- 下一步实现时应先做统一 token renderer，再接 TM 详情和编辑框，不要直接把预览 HTML 塞进应用。

---

## 8. 相关文档

- [MUST_DO.md](../MUST_DO.md)
- [P0_GUARD_INDEX.md](../P0_GUARD_INDEX.md)
- [AGENT_CHECKLIST.md](../AGENT_CHECKLIST.md)
- [桌面端UI规范.md](../archive/1.x-pyqt/DESKTOP_UI_SPEC.md)
- [BUGS.md](../BUGS.md)
- [FEATURE_GUARD_INDEX.md](../FEATURE_GUARD_INDEX.md)
- [SMOKE.md](../SMOKE.md)
- [RELEASE_CHECKLIST.md](../RELEASE_CHECKLIST.md)
- [LIMITATIONS.md](../LIMITATIONS.md)
- [UI_TAG_SPEC.md](UI_TAG_SPEC.md)
- [UPDATE_POLICY.md](../release/UPDATE_POLICY.md)
- [历史需求对照（归档）](../archive/legacy-entry/REQUIREMENTS_AND_PROCESS_COMPARISON_2026-12-04.md)
