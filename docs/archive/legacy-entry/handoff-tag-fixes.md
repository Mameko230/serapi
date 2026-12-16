# 交接文档：Serapi Tag 修复任务（F9 弱编号 + Tag 规则 pattern）

> 生成时间：2026-12-14。本文档供接手 agent 使用；内容涵盖仓库规范索引、会话内产品决策、
> 待办 Bug 详情、已定位代码事实、测试环境与执行顺序。
> **本文档及 `working files/` 下所有文件均为未跟踪文件，禁止 `git add` / 提交。**

---

## 一、仓库内的规范（接手先读）

仓库根目录：`C:\Users\Admin\Documents\GitHub\serapi`

| 文件 | 作用 |
| --- | --- |
| `AGENTS.md` | 最高优先：A/B/C 分级、红线、门禁命令、交付格式 |
| `ARCHITECTURE.md`、`CONTEXT_STATE.md` | 架构与现状（P0 语义见 ARCHITECTURE 第 3 节） |
| `docs/README.md` | 文档入口，按任务跳转 |
| `docs/MODULE_GOVERNANCE.md` | 新功能 owner module 选择 |
| `docs/PR_COLLABORATION.md` | Scope lock、最小验证 |
| `docs/adr/` | 已批准的 ADR；Tag 相关红线以 ADR-0010 为准 |
| `docs/MUST_DO.md`、`docs/P0_GUARD_INDEX.md` | 碰 P0 必查 |
| `docs/UNRELEASED.md` | 未发版留痕（合入 main 必须同步更新） |
| `docs/BUGS.md`、`docs/FEATURE_GUARD_INDEX.md` | 守卫登记账本 |
| `docs/SMOKE.md`、`docs/SMOKE_RESULTS.md` | 真机冒烟编号与结果 |
| `docs/release-evidence.json` | Release channel 依据 |

**结论：开发规范全部在仓库内**，接手 agent 按仓库文档执行即可；本文档第二节起的内容
**不在仓库中**，是必须在交接中传递的会话约定与产品决策。

### 门禁（提交前必跑）

```bash
python scripts/check_arch.py
python tests/run_all.py --full
cd electron && npm test
```

---

## 二、不在仓库里的会话约定（重要）

### 工作流程约定

1. **任务分级**按 AGENTS.md。本次 Tag 修复触碰 P0 写回语义，属 **C 类**；但方案已与用户
   多轮 grilling 对齐，按 ADR-0010 边界做「结构性区分」即可，无需新 ADR。禁止临时绕过或
   创可贴式打补丁。
2. **PR-only**，禁止直接 push `main`。用户已给常驻授权：**已达成共识的内容，提 PR →
   CI 全绿 → 直接合入 main → 删除分支**。不要自己开额外分支去合（有过开一堆分支的前科）。
3. **Scope lock**：一个 PR 一个主题，声明 Scope / Out of scope。
4. 用户要求常驻启用两个 skill：`grilling`（方案不闭合 / 有争议时主动 grilling，一次一个
   问题）、`ui-ux-pro-max`（本项目涉及前端时启用）。
5. 用户对 AI 生成内容污染敏感：证据不充分要明说并标注「待真机验证」，不猜、不编造。
6. **脱敏红线**：真实 URL、项目 GUID、项目名、正文、账号一律不得进入提交、日志、截图、
   fixture。用户提供的真实 memoQ 文档 URL 只可用于临时打开测试。

### 当前仓库状态

- `main = 7ab3fe9`，**v2.3.3 prerelease 已发布成功**（GitHub Release 已出；latest channel
  仍是 v2.3.1）。
- 工作区干净，仅有未跟踪的 `working files/`，**禁止 `git add`**。
- 有一个历史遗留 backlog 编号 **E274**（用户问过内容；详情查 `docs/BUGS.md` 或事件日志）。

### 已闭合的产品决策（Tag 语义，后续必须遵守）

1. **memoQ 逻辑**：原文有 Tag 而译文一个 Tag 都没有时，也必须能确认——最多产生 QA 提示，
   **绝不能因此阻止写回或确认**。
2. F9 插入的就是「当前原文 occurrence 的下一个 Tag」：编号暂缺（output／NumID 为空）但
   已绑定源 occurrence 的 Tag，**允许插入／写回／确认**；UI 上可暂不显示 `#编号`，但不得
   硬挡操作。
3. 真正来源未知或匹配歧义的 Tag（`bindSourceTags()` 设置 `nativeError` 的那一类）：
   **仍拒绝写回并保留草稿**，这层不能放宽。
4. 译文中同一 Tag 允许出现**明确的额外副本**（如换行符比原文多），用户手动复制或敲
   Enter 产生；额外副本的写回身份取**项目级 Tag 规则中最后一个匹配的定义**（固定下来）。
5. 换行 Tag 视觉绑定：项目可在 Tag 规则界面把某类 Tag 定义为换行功能；编辑器识别后按
   Enter 视觉换行，写回时按原文换行 Tag 的语义身份与顺序映射（详见此前的 ADR/会话结论）。
6. 用户级换行规则：全局默认仅空键值 Tag；**每个项目可单独定义换行规则**，项目规则优先。

---

## 三、待办：v2.3.3 发布后用户报告的 2 个新 Bug

### Bug 1：F9 插入 Tag 被「原生编号尚未载入」硬挡（P0）

- **现象**：按 F9 永远提示「Tag 原生编号尚未载入，请等段详情加载后重试」，无法插入；
  写回也被「Tag 缺少可写回的原生引用 / 找不到原生引用」拒绝。
- **已定位代码事实**（均已读码确认）：
  - `electron/workspace/f9-insert.js`：
    - `sourceTags` 已过滤为 `token.t === "tag" && token.nativeRef`，能看到该提示说明
      token 有 `nativeRef.symbol` 但编号字段为空；
    - `selectNext()`（约第 32 行）用 `deps.hasWritableNativeRef(missing)` 决定 `writable`；
    - 第 81 行据此 toast 并返回。
  - `electron/workspace/tag-core.js`：`TagCore.hasWritableNativeRef()` 要求
    `symbol.output` 或 `symbol.NumID` 非空 → 编号为空即判不可写。
  - `electron/workspace/app.js`：`missingTagAttrs()`（约 5197 行）在
    `token.nativeError || !token.attrs || !token.nativeRef || !hasNativeId` 时返回 token；
    `saveCurrentSegment()`（约 5281 行）据此提示并 return。`!hasNativeId` 单独构成阻塞
    是本次要拆掉的部分。
  - `electron/workspace/tag-core.js` `verifySymbols()`：目前仅 `allowMissingNativeIds`
    （direct 写回）时容忍响应缺编号；view 写回若服务端给暂缺编号的 Tag 补发了
    output／NumID，严格比较可能误杀。
- **修复方向**（与第二节决策一致）：
  - F9：不再把「缺 output／NumID」当不可写；只要它是当前原文 occurrence 的有效 Tag
    token 就插入，保留完整 name／display／attributes／raw symbol；UI 可隐藏 `#编号`。
  - 写回预检：`!hasNativeId` 不得单独阻塞；保留 `nativeError`、无 `nativeRef.symbol`、
    无法形成服务端 Tag 结构的拦截。
  - `verifySymbols()`：期望 token 已绑定唯一源 occurrence、编号为空，而服务端返回同一
    语义身份并补上编号 → **接受服务端编号为权威**；期望有编号而服务端缺编号 → 仍拒绝
    （维持 direct 写回既有例外）。不回退到排序语义 key 比较。
  - **禁止**：伪造 output／NumID；对未知来源 Tag 一概放行。

### Bug 2：Tag 规则添加界面 pattern 导致其他 Tag 全不可见

- **现象**：点击源 Tag 弹出的添加界面，pattern 输入框默认显示 `mq:rxt`（memoq 全部 Tag
  前缀）；用户为了加入 `<br>` 输入后，其他所有 Tag 全部不可见。
- **已确认事实**：
  - `electron/workspace/index.html` 中 `#tagProfilePattern` 的 `mq:rxt 或 item_*` 只是
    **placeholder**，不是已保存值；
  - `openTagProfileEditor()` 对新规则应把 value 设为 `""`；
  - `openTagProfileFromPill()`（约 2508 行）理论上用被点击 token 的 `name || display`
    生成 pattern；
  - 开发实例 localStorage 中项目 profile 规则数为 0、deleted 为 0。
- **根因尚未复现，禁止先猜**。待查：
  - 用户输入 `<br>` 时选择了哪个分类（newline／hidden／其他）；
  - 实际 `<br>` token 的 `name/display/attrs` 是什么；
  - 规则是否被误判为 newline／hidden 导致所有 Tag 不显示；
  - `tag-profile.js` 的 `ruleMatches()`（转义精确匹配 + 仅 `*` 通配）是否符合用户预期；
  - 用户想表达「显示为 `<br>` 的 Tag」时，编辑器是否应自动取 token 实际 name/display，
    而不是让用户猜内部模式。
- 复现后若分不清「过滤错误」与「样式分类错误」，**grilling 用户，一次一个问题**。

---

## 四、测试环境

> 本节环境属于原机器，**不随交接转移**。接手 agent 需在本地重新搭建。

### 启动开发实例（Git Bash）

```bash
env -u ELECTRON_RUN_AS_NODE \
  SERAPI_REMOTE_DEBUG=9224 \
  SERAPI_ENGINE_URL='<真实文档 URL，向用户索取；严禁写入任何提交物>' \
  SERAPI_ENGINE_SHOW=1 \
  SERAPI_DEBUG=1 \
  ./node_modules/electron/dist/electron.exe . --no-sandbox
```

注意：若继承 `ELECTRON_RUN_AS_NODE` 会报
`TypeError: Cannot read properties of undefined (reading 'getPath')`，故必须 `env -u`。

### 临时 CDP 工具

`working files/cdp-eval-tag-ui.js`（未跟踪），用法：

```bash
node "working files/cdp-eval-tag-ui.js" 9224 "<target URL 非敏感片段>" "<JS expression>"
```

只返回脱敏结果。任务结束须**删除该脚本并停止 dev 实例**。

### 真机测试纪律

- 只回传计数与结构：源／目标 `.tag-pill` 数、token 的 `name/display/tagType/attributes`
  计数、`nativeRef.symbol.output/NumID` 空或非空、`nativeError` 有无；**不回传正文、项目名、
  GUID、URL**。
- 每个测试段测完恢复原内容与状态。
- 「源有 Tag／目标无 Tag 可确认」路径单独验证，结论只记
  「目标无 Tag 可确认，QA 提示待查」，**不得宣称完整 P0 通过**。
- 写回后按行 API 回读 Tag 数、顺序、属性做交叉验证。

---

## 五、执行顺序

1. 在真实文档脱敏复现两个 Bug，记录修复前行为（toast 文案、DOM 计数、有无 PUT）。
2. **先补失败测试**：
   - F9：源 token 有 `nativeRef.symbol` 但 output／NumID 均为空时，`selectNext()` 仍可选
     出、不报「原生编号尚未载入」；无 `nativeRef` 或 `nativeError` 的 token 仍不可获得身份；
   - 写回：缺编号但已绑定 occurrence 可写；`nativeError` 仍拒；
   - `verifySymbols()`：服务端补发编号可接受；身份／顺序／属性不一致仍拒；
   - Tag profile：点击源 Tag 生成规则 draft 时 pattern 取自实际 token，而非 placeholder。
3. 最小修改落在：`f9-insert.js`、`app.js` 写回预检、`tag-core.js`（verify／write-plan
   边界）、`tag-profile.js`／`app.js` 的点击规则草稿生成。
4. 跑三项门禁 + 针对性测试。
5. 更新账本：`docs/UNRELEASED.md`、`BUGS.md`、`FEATURE_GUARD_INDEX.md`、`SMOKE.md`、
   `SMOKE_RESULTS.md`；P0 语义变化同步 `P0_GUARD_INDEX.md`。
6. 创建**单一修复 PR** → CI 全绿 → 按常驻授权合入 main → 删分支。
7. 收尾：停 dev 实例、删 `working files/cdp-eval-tag-ui.js`。
8. **不要主动发版**，除非用户另行要求。

---

## 六、交付回复必须明确

- 三个问题各自修了什么：F9 弱编号放行 / 写回不阻塞 / `<br>` 规则过滤；
- 哪些是真机通过、哪些仍待 `direct:true`、Setup 或完整 P0 矩阵复测；
- 分类（本次属 C 类，按 ADR-0010 边界执行）、守卫位置、最小验证证据。

---

## 七、后续 Bug 批次（E276，2026-12-14 闭环）

用户在 E275 合入后又报告三个问题，已定位并修复（单一 PR，账本见 UNRELEASED/BUGS/
FEATURE_GUARD_INDEX/SMOKE E276/P0_GUARD_INDEX）：

1. **Enter 加换行后光标漂移、显示不正确、行内冒出 `<br>`**：`editor-actions.js` Enter
   分支要求 `event.target.closest('.target-text')`，而 contenteditable 在
   `.b-target-editor` 根上，真实 keydown 目标是根 → 拦截从未生效，Chrome 默认
   insertParagraph 分段。修复：目标在编辑器内时从 selection 回退解析行（同 Backspace
   分支策略）+ `isComposing` 守卫。
2. **写回 `write ERR ... null.nodeType`**：是问题 1 畸形 DOM 的下游（memoQ 页内空
   指针）。Enter 修复后消除；写回推进到 token 绑定层后暴露独立问题——源换行 Tag 弱
   编号（同名同号）时多换行位置绑定被拒「Tag 无法唯一对应原文 occurrence」，登记未
   闭环，待独立 PR。
3. **点源 pill 新建规则显示名称填 `<br>`**：`tag-core.js` 新增 `suggestRuleLabel()`
   剥 `#NumID` 前缀与尖括号（→`br`）；定位仍只由 pattern（内部名）决定。

守卫：`tests/test_editor_actions.js`、`tests/test_tag_core.js`。dev 真机复测：Enter/
Backspace 拦截、0 残留 br、模型与 DOM 一致、写回 nodeType 消除。
