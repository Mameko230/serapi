# 用户要求 vs 仓库流程：对照汇总

> 历史审计归档（原文 2026-12-04）。现役规范以 AGENTS / ARCHITECTURE / P0_GUARD_INDEX / UI_TAG_SPEC / PR_COLLABORATION 为准；本文件仅追溯决策来源。

> 日期：2026-12-04  
> 范围：本项目开发过程中用户明确提出的产品/交互/审美/发布要求，与仓库现有 MD 流程文档的对照。  
> 依据：[AGENTS.md](../../../AGENTS.md)、[AGENT_CHECKLIST.md](../../AGENT_CHECKLIST.md)、[MUST_DO.md](../../MUST_DO.md)、[P0_GUARD_INDEX.md](../../P0_GUARD_INDEX.md)、[RELEASE_CHECKLIST.md](../../RELEASE_CHECKLIST.md)、[TESTING.md](../../PR_COLLABORATION.md)、[桌面端UI规范.md](../1.x-pyqt/DESKTOP_UI_SPEC.md)、[DEV_PITFALLS_AND_TASTE.md](../../design/DEV_PITFALLS_AND_TASTE.md)、[UI_TAG_SPEC.md](../../design/UI_TAG_SPEC.md)、[UPDATE_POLICY.md](../../release/UPDATE_POLICY.md)。
>
> **2026-12-04 文档补齐状态**：`UI_TAG_SPEC.md`、`UPDATE_POLICY.md` 已新增；`AGENT_CHECKLIST.md`、`MUST_DO.md`、`P0_GUARD_INDEX.md`、`RELEASE_CHECKLIST.md` 和 UI 规范指针已同步。下表的“文档缺口”已收敛，剩余主要是**实现与真机验证**。

---

## 1. 用户要求归纳

### 1.1 产品与发布

- Windows 只发 **Setup**，不再发 portable；
- Setup 不捆绑 StarDict 词典，用户自行安装到 `%USERPROFILE%\.serapi\dictionaries`；
- 正式 Release 要能更新检查、下载、校验；
- 发布说明不能乱码，不能丢失机器可读 checksum；
- 同版本 force push 后要重新核对资产 hash；
- 下载断点续传目前只是询问，未要求立即实现。

### 1.2 功能与交互

- 更新检查：手动检查立即显示“检查中”，弹窗静态羽化，不叠两层弹窗；
- 术语高亮：
  - 原文/译文分侧，不能拿原文术语误高亮译文；
  - 增量更新，不能输入时整页抖动；
  - 段列表不参与术语高亮；
- 段列表：
  - hover 跟随鼠标，不抽搐；
  - 选中中间行时不强制顶到列表顶部；
  - 会制造抖动的局部动效可以删除；
- Tag 插入：
  - Tag 是原子图形，不能拆分；
  - 用户选区包含就写，没包含就不写；
  - 不自动扩选、不自动补全、不因不完整直接拒绝；
  - 原文没有的 Tag 不写入译文；
  - 多行 newline tag 不要求与原文位置逐行对齐；
  - 跨行按换行 token 拆行，覆盖范围由当前译文选区决定；
  - 整句插入和片段插入应共用同一语义；
- Tag 展示：
  - 优雅、高级、克制，接近 Apple / Figma；
  - 最终选 F3-B Highlighter：中性 marker、当前对单色点亮、不预分配颜色表；
  - 嵌套层级用刻度表达；
  - 闭合 Tag 保留完整身份，不能只显示 `/`；
  - 原文/译文统一 token 渲染；
  - 同步应用到编辑框；
  - 只有真正换行 Tag 用 `↵`。

### 1.3 流程与协作

- 先评估，再改代码；不要急着动实现；
- 先看方案/预览，确认后再接应用；
- 改完 dev 冒烟，再决定是否发版；
- 没有明确指令不 commit / push / 发版；
- 隐私信息不能进入提交、日志、截图、fixture；
- 设计要遵守仓库 UI 规范；
- 使用仓库安装的 UI UX Pro Max skill；
- 交付要说明：改了什么、守卫在哪、哪些待真机。

---

## 2. 仓库 MD 要求归纳

### 2.1 AGENTS.md / AGENT_CHECKLIST.md

- 必须遵守 AGENT_CHECKLIST；
- 提交前跑全量离线测试；
- Electron contracts 全部通过；
- 行为保持的重构与新功能/API 接线分开提交；
- 接 memoQ API 前查 fixture；没有则标“待真机验证”；
- 合成 fixture 标 `synthetic: true`；
- 每个真实 bug 留守卫，登记 BUGS / FEATURE_GUARD_INDEX / SMOKE；
- 交付说明写清改动、守卫、待真机；
- 字体族/字号/字重默认走 token；
- TM/TB 修改后同时失效前端和 Engine 缓存；
- 发布/推送/tag 必须等用户明确信号；
- Windows Release 只跑 Windows workflow，正式 Release，macOS 暂停。

### 2.2 MUST_DO / P0_GUARD_INDEX

- P0-01 不写错行；
- P0-02 不假保存；
- P0-03 不丢译文；
- P0-04 确认不错行；
- P0-05 不无意改状态；
- P0-06 换行 Tag 不丢不多；
- P0-07 不绕过权限；
- P0-08 不泄露隐私；
- P0-09 失败不破坏内容；
- 没有真机结果只能写“已实现，待真机验证”。

### 2.3 RELEASE_CHECKLIST

- P0 门禁先过；
- 全量测试、bridge 检查、结构回归；
- Setup 安装包上验证改动面；
- patch 未跑全量 N1–N24 时，Release notes 明列未覆盖项；
- sidecar / 打包资源 / 干净环境安装；
- Release body 保留 `installer: ... SHA256 ...` 机器行；
- 不新增遥测/自动下载。

### 2.4 TESTING.md

- L0 快速自检；
- L1 提交前全量；
- L2 发版前全量 + contracts + 构建 + 真机冒烟；
- 真实页面探针只在桥接/选择器/版本适配时做；
- 合成 DOM/Angular shim，不提交真实页面快照。

### 2.5 桌面端UI规范.md

- Acrylic 只在页面底层；
- 工作卡片轻薄半透明，编辑区透明；
- 浮层接近不透明，保证表单可读；
- Tag 是自绘胶囊，不是图片；
- 长显示名称/属性/编号，短显示编号；
- 颜色按名称稳定哈希；
- 换行 Tag 转为真实块边界；
- 字体默认走 token；
- 不在大面板叠多层半透明渐变。

### 2.6 UI_TAG_SPEC.md（新增）

- Tag 原子，不可拆分；
- 选区覆盖即整体写入，不自动扩选/补全/拒绝；
- 原文没有的同类 Tag 不写入；
- 整句/片段共用 token 路径；
- 多行 newline 不要求位置对齐，按 token 拆行；
- 闭合 Tag 完整身份；
- F3-B 视觉与编辑框 compact 模式；
- 玻璃只做小表面，编辑框不做每 Tag 实时 blur；
- 补 token 守卫与 E164。

### 2.7 UPDATE_POLICY.md（新增）

- 检查更新 Atom 优先，API 只在缺资产/digest 时回退；
- API 缓存/ETag 降频；
- 镜像只服务安装包下载；
- Release body 保留 `installer:` 机器行且必须 UTF-8；
- 断点续传当前明确不做，后续另立任务。

---

## 3. 对照矩阵

图例：✅ 已对齐 / 🟡 部分对齐或未成文 / 🔴 文档缺口 / ⚠️ 存在冲突或需要决策

| # | 用户要求 | 文档对应 | 状态 | 说明 |
|---|---|---|---|---|
| 1 | Setup-only，无 portable | RELEASE_CHECKLIST、packaging tests | ✅ | 2.2.1 已按此发布 |
| 2 | 不捆绑词典 | README、packaging tests | ✅ | 用户自行安装 |
| 3 | 更新弹窗静态羽化、立即检查 | UI 规范性能原则、UPDATE_POLICY 第5节 | 🟡 | 行为已实现；验收仍靠真机/手感 |
| 4 | 术语高亮分侧、增量、不抖 | P0/feature guards | ✅ | 已有定向/增量守卫；原始需求仍建议补入 UI/feature 索引 |
| 5 | 段列表 hover/选中不抽搐 | AGENT_CHECKLIST §12.4 | ✅ | 规则已补，contract 已存在 |
| 6 | Tag 原子、尊重选区、不自动决定 | UI_TAG_SPEC、AGENT_CHECKLIST §12.3、MUST_DO | 🟡 | 已实现 token 选区/原子 Tag；真机待 E164 |
| 7 | 片段插入与整句同语义 | UI_TAG_SPEC §4 | 🟡 | token 路径已接入 TM/语词检索；真机待 E164 |
| 8 | 原文没有的 tag 不写入 | UI_TAG_SPEC §4.2、P0-06 补充 | ✅ | `mapFragmentTokensToSource` 过滤；dev 合成冒烟通过 |
| 9 | 多行 newline 不做位置对齐 | UI_TAG_SPEC §4.2/4.3 | 🟡 | 按行数过滤、按当前译文选区拆行；真机待 E164 |
| 10 | Tag 展示 F3-B / 完整闭标签 | UI_TAG_SPEC §2/§3 | 🟡 | F3-B 展示已接入；真机待 E164 |
| 11 | 应用到编辑框 | UI_TAG_SPEC §3.2/§7 | ✅ | 编辑器和 TM 详情都使用 F3-B renderer |
| 12 | API 限流：Atom 优先、缓存/ETag | UPDATE_POLICY §1 | ✅ | ETag/304 已接入；真机限流观察待做 |
| 13 | 镜像只服务下载 | UPDATE_POLICY §1/§3 | ✅ | 边界已明确 |
| 14 | 断点续传 | UPDATE_POLICY §3.3 | ⏸ | 明确暂不做，另立任务 |
| 15 | 先评估再改代码 | AGENT_CHECKLIST §12.1 | ✅ | 已成文 |
| 16 | 先看设计预览再实现 | AGENT_CHECKLIST §12.1 | ✅ | 已成文 |
| 17 | 不明确指令不 commit/push/发版 | MUST_DO、AGENTS | ✅ | 已遵守 |
| 18 | 提交前全量测试 + contracts | AGENTS、TESTING、AGENT_CHECKLIST | ✅ | 文档已统一为当前 11 个；2.2.1 已跑 62/62、10/10 |
| 19 | 真机/干净安装 | RELEASE_CHECKLIST、SMOKE | ✅/⚠️ | 2.2.1 仍列 E164、E166–E168 待真机；符合 patch 明列缺口，但不是“全绿” |
| 20 | Release notes 不乱码、不丢 checksum | RELEASE_CHECKLIST §5、UPDATE_POLICY §2 | ✅ | 已补 UTF-8 / force tag hash 同步规则 |
| 21 | 隐私脱敏 | P0-08、AGENTS | ✅ | 明确红线 |
| 22 | 字体 token | AGENTS、UI 规范 | ✅ | 设计稿用系统字体栈，接入时必须换 token |
| 23 | 使用 UI UX Pro Max skill | AGENT_CHECKLIST §12.2 | ✅ | 已安装 `.agents/skills`，流程已补 |
| 24 | Apple / Figma 审美 | UI_TAG_SPEC + UI 规范指针 | 🟡 | 设计语言已文档化；实现未开始 |
| 25 | 编辑器即预览、映射后才应用样式 | UI_TAG_SPEC §2.5 | 🟡 | 已实现映射/`\n` 换行；真机待 E166 |
| 26 | QA 范围说明与批量入口 | UI_TAG_SPEC、QA 面板 | 🟡 | 已加“当前句段”与 memoQ 入口；真机待 E167 |
| 27 | Tag 写回失败可解释、保留草稿 | P0-09、BUGS | 🟡 | 已加预检/分阶段提示；真机待 E168 |
| 28 | 个人词库导入格式 | BUGS、SMOKE E165 | ✅ | JSON-only 提示已发 2.2.1；XLSX/CSV/ZIP 另立 #17 |

---

## 4. 主要发现

### 4.1 对齐得比较好的部分

- **发布权限**：用户要求“等明确指令”，与 MUST_DO/AGENTS 完全一致；
- **P0 写回红线**：用户对不写错行、不假保存、不丢内容的关注，与 P0 文档一致；
- **隐私**：双方都是硬红线；
- **测试门禁**：全量 + contracts 已在 2.2.1 执行；
- **Setup-only**：与 release checklist/packaging 已对齐；
- **真机诚实标注**：2.2.1 Release notes 保留 E164、E166–E168 未覆盖项，没有写成全部通过。

### 4.2 用户要求比文档更严格/更细的部分

- “先评估、先看方案、再动代码”；
- Tag 原子性和“不要把用户选择替用户改掉”；
- 片段插入与整句插入共用语义；
- 空值 Tag / 多行 Tag 不做位置对齐；
- F3-B 的具体视觉语言（中性 marker、按需配对高亮、完整闭标签）；
- 玻璃只做小表面、编辑框不做每 Tag 实时 blur；
- 设计前先看可交互预览。

这些原先主要存在于对话或 [DEV_PITFALLS_AND_TASTE.md](../../design/DEV_PITFALLS_AND_TASTE.md)；**2026-12-04 已补成正式规范**：

1. [UI_TAG_SPEC.md](../../design/UI_TAG_SPEC.md)：原子 Tag、选区、片段/整句、原文校验、F3-B、编辑框 compact；
2. [UPDATE_POLICY.md](../../release/UPDATE_POLICY.md)：Atom/API 边界、缓存/ETag、镜像、断点续传暂不做；
3. [AGENT_CHECKLIST.md](../../AGENT_CHECKLIST.md) 第 12 节：评估 → 预览 → 实现、skill 使用、玻璃/性能边界；
4. [MUST_DO.md](../../MUST_DO.md)：Tag 原子选区交互不变量；
5. [P0_GUARD_INDEX.md](../../P0_GUARD_INDEX.md)：P0-06 的 Tag 原子选区补充；
6. [RELEASE_CHECKLIST.md](../../RELEASE_CHECKLIST.md)：UTF-8、force tag hash 同步、Setup-only/无词典。

### 4.3 文档缺口（已收敛）

原先缺的 6 项中，已有 5 项转成正式文档；仍待实现/验证的是：

- Tag 原子选区和片段插入的**代码行为**；
- API 缓存/ETag 的**代码实现**；
- 断点续传的**独立任务**（当前明确暂不做）；
- Tag/Edit 的真实 UI 接入与 E164 真机；
- Release 后的干净 Setup 安装和旧客户端更新检查（E161–E163）。

### 4.4 文档内部不一致（已修复）

- `AGENT_CHECKLIST.md` 已明确当前 Electron 主线与文档入口；
- `AGENT_CHECKLIST.md` Windows Prerelease 已改为 Setup-only 正式 Release；
- `MUST_DO.md` / `AGENT_CHECKLIST.md` contracts 已统一为当前 11 个；
- `RELEASE_CHECKLIST.md` N1–N15 已统一为 N1–N24；
- `桌面端UI规范.md` 顶部已加适用范围指针：PyQt6 基线，Electron Tag 以 `UI_TAG_SPEC.md` 为准。

仍建议后续统一：

- `MUST_DO.md` 的 N1–N24 与 release notes/SMOKE 的实际编号范围仍需按当前仓库条目复核；
- `AGENT_CHECKLIST.md` 里历史 2.0.x 章节保留作背景，不应作为当前版本依据。

### 4.5 真正的行为冲突

| 冲突 | 用户要求 | 当前代码/文档 | 需要决策 |
|---|---|---|---|
| Tag 不匹配时是否拒绝插入 | 用户选错是用户的事；按选区写入 | `insertHit` 当前对不完整 tag 直接 toast 拒绝 | 改成“按选区原子写入 + 让 memoQ 校验”，并补 P0-06/新守卫 |
| 片段插入 | 与整句共用语义 | `insertConcordance` / 纯文本路径 | 新增 token-aware fragment 插入 |
| 闭标签显示 | 完整身份，不能只显示 `/` | 现有 target preview 显示原始 label；source 仍是纯文本 | 统一 token renderer，保留 displaytext 完整身份 |
| 大面板玻璃 | 用户喜欢玻璃 | UI 规范/性能要求禁止大面板实时 blur | 小表面 glass，大面板静态 Acrylic；需要写清楚，避免误做全屏 blur |

---

## 5. 文档补齐结果与下一步

### 5.1 已完成的文档补齐（2026-12-04）

1. 新增 [UI_TAG_SPEC.md](../../design/UI_TAG_SPEC.md)：
   - 原子 Tag；
   - 选区语义；
   - 原文 tag 校验；
   - 片段/整句统一插入；
   - 闭合标签完整身份；
   - F3-B 视觉 token；
   - 编辑框 compact 模式；
   - 玻璃/性能边界。
2. 更新 [AGENT_CHECKLIST.md](../../AGENT_CHECKLIST.md)：
   - 明确当前 Electron 主线与文档入口；
   - 10 个 contracts；
   - Windows Setup-only 正式 Release；
   - 评估/预览流程；
   - skill 使用约定；
   - 玻璃/性能与 Tag 纪律。
3. 更新 [MUST_DO.md](../../MUST_DO.md)：
   - contract 数量；
   - 增加 Tag 原子选区交互不变量；
   - 指向 P0-06/UI_TAG_SPEC。
4. 更新 [P0_GUARD_INDEX.md](../../P0_GUARD_INDEX.md)：
   - 增加“Tag 原子选区补充（待实现）”；
   - 明确现有 `insertHit`/`insertConcordance` 尚未满足。
5. 更新 [RELEASE_CHECKLIST.md](../../RELEASE_CHECKLIST.md)：
   - force tag 后重新核对 size/SHA256；
   - Release body UTF-8 + `installer:` 行；
   - Setup-only / 无词典；
   - N1–N24 统一。
6. 新增 [UPDATE_POLICY.md](../../release/UPDATE_POLICY.md)：
   - Atom 优先、API 缓存/ETag；
   - 镜像只下载；
   - 断点续传暂不做。
7. 更新 [桌面端UI规范.md](../1.x-pyqt/DESKTOP_UI_SPEC.md)：
   - 标注 PyQt6 历史基线；
   - Electron Tag 以 UI_TAG_SPEC 为准。

### 5.2 下一步：实现顺序

1. Tag 展示统一 renderer（TM full + editor compact）；
2. token-aware 片段插入 + 原文 tag 校验 + 跨行拆行；
3. API 缓存/ETag；
4. 断点续传按需求另评。

### 5.3 验证

- Tag 展示：截图/样式契约 + 真机视觉；
- Tag 插入：token 单测 + P0-06 + E164 真机；
- API：mock Atom/API 限流测试；
- Release：干净 Setup 安装 + 更新检查。

---

## 6. 结论

- 用户的核心产品判断与仓库 P0/发布流程**大方向一致**；
- 用户对 Tag 语义、片段插入、F3-B 和“先评估再改”的要求**已转成正式文档**；
- 当前已从“规则没写”推进到“**展示与 token 片段插入已接**”：F3-B renderer、TM/语词检索选区插入、原文 Tag 过滤、跨行拆行均已落地；
- 剩余风险是**真机行为未验证**（E164、E166–E168）以及断点续传未做；API ETag 已接入；
- 第二个风险是后续实现偏离 F3-B 规范，例如重新引入永久彩虹色或 88% 纸底；
- 第三个风险是发布后未按 `RELEASE_CHECKLIST.md` 复核 force tag 的 hash/UTF-8/机器 checksum。

下一步是 E164/E166–E168 真机；XLSX/CSV/ZIP 双语导入按 issue #17 另立任务；断点续传暂不做。
