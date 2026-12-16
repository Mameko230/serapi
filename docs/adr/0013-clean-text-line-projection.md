# ADR-0013: 工作区单一干净文本行投影

- Status: accepted
- Owner: maintainer
- Date: 2026-12-16
- Approved: 2026-12-16（用户确认）
- Supersedes: none
- Related: E293、E294、ADR-0010（视觉换行是 projection）

## Context

E293 修了 Tag 徽章文本进入正文；E294 修了 detail 文本投影中的 `[label]` 占位。
两项修复之后，model 与 DOM 的文本基线仍有多套口径并存，当前 main 的
E294 复测仍会命中：

1. **换行 Tag 的行结构被丢掉。**
   sidecar 的 `_tokens_to_clean_lines`（detail）与 `runs_to_lines`（listRows）
   只按 `t: newline` 分行，所有 Tag token 都跳过；而 workspace 的
   `RowCore.tokensToRuns`、`tagRender.runsFor` / `projectLines` 会按项目
   Tag 规则把 `mq:ch` 或项目自定义换行 Tag 投影成新行（ADR-0010 §5：
   视觉换行只是 projection，runs 保留原生 token）。
   只读探针：`text "A" + tag mq:ch + text "B"` 在 sidecar detail 投影为
   `tgtLines = ["AB"]`，workspace 投影为 `["A", "B"]`。
2. **模型文本被 240 截断。**
   `_workspace_normalize` 与 `_workspace_normalize_segment` 的 `src`/`tgt`
   是 `" ".join(lines)[:240]`；同一次返回的 `srcLines`/`tgtLines`、runs
   和编辑器 DOM 都是全文。只读探针：260 字符文本的 `tgt` 长度 240，
   `tgtLines[0]` 长度 260。`seg.tgt` 被拿去和 DOM 做基线比较时，长段
   未编辑也会被判脏。
3. **没有单一 owner。**
   draft restore（`persistence-core.planDraftRestore`）、本地编辑态
   （`local-edit-state`）、E293 自愈（`segment-detail.cleanTextsFromRuns`）、
   编辑器（`editor-input.handle/reconcile`）和远端补丁（`engine-sync`
   的 `REMOTE_CONTENT_FIELDS`）都各自从 token/run 重建文本行，有的只认
   `t:newline`，有的直接用提交/展示字段；失败时互相覆盖。

现有守卫 `tests/test_workspace_lines.py` 的 `mq:ch + newline` 用例把
sidecar 的非视觉行口径当作正确基线，因此没有拦住上述缺口。

后果：detail 到达、切走或远端补丁时，未编辑的含换行 Tag 段或长文本段
被 `editor-input.reconcile` 判脏；草稿基线、restore 冲突、E283 写回权威
比较和本地编辑态自愈都使用错误基线。E294 真机若覆盖这类段会复现
（按 Q6 决定，先在当前 main 记录失败证据，修复后再验收）。

本次触碰 canonical Segment 的文本/行口径（`src`/`tgt`、`srcLines`/`tgtLines`、
`_serverTgt`）及其跨模块消费，按 `AGENTS.md` / `ARCHITECTURE.md` 属于 C 类；
先写本 ADR，批准后再实现。

## Decision

1. **唯一投影。**
   workspace-tag 提供一个纯的「干净文本行投影」：
   - 输入：`srcRuns` / `tgtRuns`（canonical token/run，含 Tag native token）与
     当前项目 Tag 规则；输出每一行的完整文本与 joined 文本。
   - 行边界：显式 `t:newline` 加上当前项目规则判定为换行的 Tag，判定
     与渲染/限额使用的 `isNewlineTag` / `tagRuleFor` 一致；不再按名字
     维护第二套硬编码清单。
   - 文本：只累加 `t:text`；Tag 的 label/徽章/pill 不进入文本；零宽
     占位符等编辑器 caret 装饰的处理与 `editor-dom-core.cleanLines` 一致。
   - 不做 240 字符截断。展示用的截断只能是渲染层/预览层派生值，不能
     写回模型基线或参与比较。
   - joined 规则保持现有 `lines.join(" ")`，避免改变写回/草稿比较格式。

2. **状态所有权与消费方。**
   - 投影语义和项目 Tag 规则归 **workspace-tag**；落在现有 workspace-tag
     模块内，不新建第二套文本模型或 store。
   - detail 到达时的 `src`/`tgt`、`srcLines`/`tgtLines`、`_serverTgt`
     归 **workspace-detail**：只能由上述投影派生，不能直接采信 sidecar
     摘要或截断字段。
   - `handle`/`reconcile` 与渲染前后 DOM↔model 收编归 **workspace-editor**：
     编辑中 DOM 仍是真值（P0-01），但更新 model 时必须把 runs 与投影后的
     文本一并更新；E297「销毁 DOM 前 model 是 DOM 完整投影」不变。
   - 草稿恢复、本地编辑态捕获/自愈、E283/E293 比较归各自现有 owner
     （`persistence-core` / `workspace-local-edit-state` /
     `workspace-detail`）；全部消费同一投影，不再各自遍历 token。
   - 远端补丁（`workspace-engine-sync`）不得只拿 listRows 摘要覆盖
     `seg.tgt/src`；必须与 runs 一起更新，并让文本由投影派生。
   - sidecar（host 侧 token 提供方）只负责 Engine token/run 归一化；
     `src`/`tgt` 与 `srcLines`/`tgtLines` 若继续返回，只能作为展示/兼容
     字段，不得作为 workspace 基线。**sidecar 不承担项目 Tag 规则。**

3. **不变式。**
   对任何已加载、当前未被编辑的行：
   ```text
   seg.tgt === project(seg.tgtRuns).joined
   seg.tgtLines === project(seg.tgtRuns).lines
   seg.src === project(seg.srcRuns).joined
   seg.srcLines === project(seg.srcRuns).lines
   ```
   任何写入 `seg.tgt/src`、`tgtLines/srcLines`、`_serverTgt` 的路径都必须
   维持该不变式。编辑中允许 DOM→model 收编，但收编完成后同样必须
   满足该不变式。禁止某个调用点单独用截断/摘要/旧副本改模型文本。

4. **草稿兼容。**
   `persistence-core` 的 v2 草稿格式不变，不新增 localStorage key、不写
   新本地文件、不做 schema 迁移。已有 tokens 的草稿恢复时改用同一投影
   重建行；旧徽章污染草稿继续走 E293 自愈；未来版本仍按现有规则拒绝。
   历史污染 baseTgt 的旧草稿按现有 SMOKE 说明最多提示一次并自愈。

5. **失败归属。**
   行/文本投影规则错误归 workspace-tag；detail 基线装配错误归
   workspace-detail；DOM↔model 收编/比较错误归 workspace-editor；草稿与
   快照态行派生错误归对应 autosave/persistence 或 local-edit-state owner；
   远端补丁摘要覆盖模型归 workspace-engine-sync。失败不得由列表/编辑器
   UI 吞掉，也不得通过改回摘要比较来掩盖。

6. **数据流向。**
   只读取本机已有的项目正文 token/run 与 Tag 规则；不新增网络目的地、
   不上传、不新增遥测/第三方 API、不写新本地文件或 profile；日志不输出
   正文。无新增隐私面。

7. **非目标。**
   不改写回/确认语义、Tag native 身份/写回计划、bridge/host IPC 或
   Engine allowlist；不改 newline Tag 的原生身份与排序语义；不实施
   ADR-0011；不改 UI 视觉/布局；不做性能重构。不得借本 ADR 把业务逻辑
   写进 `app.js`（只允许 deps 接线和一行壳函数）。

8. **实施顺序（本 ADR 获批后，另行 PR）。**
   - 先落纯投影辅助及对应守卫（行为保持或仅新增未接线的公共面）。
   - 再按 owner 逐段接入 detail/editor/draft/local-edit-state/engine-sync，
     每个 PR 声明 Scope 与失败归属；行为保持重构与行为修复分开提交。
   - 接入完成后删除/降级 sidecar 的非权威文本基线用途，并修正
     `tests/test_workspace_lines.py` 的旧期望。
   - 不与 E296–E298 真机账本、ADR-0011 或其他主题混在同一 PR。

## Alternatives considered

- **让 sidecar 按 `mq:ch`/`\n` 名字直接分行**：不接受。项目自定义换行
  Tag 属于 workspace 的项目 Tag 规则；在 sidecar 复制规则会立即产生两套
  真实来源，且无法覆盖项目规则。
- **只修 `editor-input.reconcile` 的比较入口**：不接受。`_serverTgt`、
  草稿恢复、本地编辑态自愈、远端补丁和 E283 比较仍使用不同基线，属于
  调用点补丁。
- **每个消费方各自规范化**：不接受。这正是 E293/E294 后仍复现的原因；
  违反「不变式优先于调用点补丁」。
- **把投影、截断和摘要一起并入新 canonical 字段并迁移持久化**：不必要。
  现有 v2 草稿和 runs 足够，先改派生口径，不改存储 schema。

## Consequences

- 正面：detail、list、编辑器、草稿、快照、远端补丁和写回权威比较共享
  同一文本基线；含换行 Tag 段和长段不再因 model/DOM 口径不同而误置脏；
  E294 剩余根因有唯一修复面，不会继续按调用点堆补丁。
- 代价：workspace-detail / editor / persistence / local-edit-state /
  engine-sync 需要注入同一个投影依赖；长段的 `src`/`tgt` 与展示截断
  分离，部分测试和预览断言需更新；投影规则错误会同时影响多个消费方，
  必须由纯函数测试先守。
- 风险：换行 Tag 的行结构口径变化会影响草稿差异比较和展示行数；必须先
  对齐 `projectLines` 与 DOM 的行语义，再补真机证据。投影依赖接入只走
  `create(deps)` 和 app.js wiring，不引入隐式全局依赖。
- 回滚：按接入 PR 分别 revert，恢复上一 owners 的调用路径；不迁移/清空
  用户草稿、不改写本地文件；回滚后 E294 真机重新标记为待验证。

## Guards

- 纯投影守卫：显式 `newline`、`mq:ch`、项目自定义换行 Tag、连续/末尾
  空行、Tag label/徽章不计文本、>240 字符全文、零宽 caret 字符；src/tgt
  两侧各一组。
- 模型基线守卫：detail 合并后 `seg.tgt/tgtLines` 与投影一致；未编辑的
  换行 Tag 段/长段 `editorInput.reconcile` 不置脏；E297 渲染前收编不变式
  仍成立。
- 消费方守卫：`persistence-core` 的 tokens→lines 恢复、`local-edit-state`
  捕获/自愈、`segment-detail` E293 自愈、`engine-sync` 远端补丁、sidecar
  contract；同步修正 `tests/test_workspace_lines.py` 的旧期望。
- 回归入口：`tests/test_editor_input.js`、`tests/test_segment_detail.js`、
  `tests/test_persistence_core.js`、`tests/test_local_edit_state.js`、
  `tests/test_draft_restore_guards.py`、`tests/test_workspace_lines.py`、
  `node electron/tests/sidecar-contract.js`、`node electron/tests/workspace-contract.js`；
  全量门禁仍为 `python scripts/check_arch.py`、`python tests/run_all.py --full`、
  `cd electron && npm test`。
- 真机：`docs/SMOKE.md` E294 补充含 `mq:ch`/项目换行 Tag 段与长段；当前
  main 先记录失败证据，修复 PR 合入后再做真机验收，未通过前只能写
  「已实现，待真机验证」。E296/E297/E298 的既有真机复测不受本 ADR 阻塞。
- P0 关联：P0-03（不丢译文）与 P0-05（不无意改状态）；无结果前不标记已修复。
