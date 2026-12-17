# Serapi 2.5.0（预发布 / Prerelease）

Windows x64 **预发布版**。channel=`prerelease`，不替代当前 v2.4.1 latest 通道。本版集中交付 inline assist（术语、句级复用及 v2 第一片），并带入 v2.4.1 之后的状态/确认稳定性、TM 命中与同文档跳转修复，以及长段术语高亮性能优化。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- **inline assist 术语与句级补全**：当前段 TB 术语前缀补全（Tab 补缺失后缀）、近形术语纠错（受控编辑距离，只替换错误片段）；进入译文时可按已加载同文档已保存句子做句级复用，并通过既有 token 映射保留可映射 Tag。仍是一条只读 ghost，Tab 接受、Esc 关闭，不自动写回。
- **上下文句级续写与 TM 精确命中**：光标所在目标句唯一对应源句后，可按完整句前缀只补缺失后缀，不重复已输入内容；未匹配前缀不回退整句，退格回可匹配前缀可重算；当前段有效 TM 命中且源句归一化后完全相等时可显示 `TM 精确命中`。排序为术语 v1 → 句级续写 → 同文档旧段完全复用 → TM 精确命中，ghost 标明类型、来源和匹配原因。
- **状态、确认与命中更稳**：恢复状态/详情同步绑定，切文档不继承上一文档状态，保存后采用服务端返回状态并刷新左栏；确认自动前进后 TMTB 原位加载、保留译文光标；快速切段隔离旧 TM/TB 请求，未缓存段 loading 正确收尾，同文档 TM 跳转的可见源优先、换行空格差异、返回按钮和 busy 状态一并修复。
- **长段高亮性能**：5000 字单段长文 TB 高亮/标点重绘改为平面偏移区间索引 + 二分查找，保留 Range fallback。

## 重点变化

### inline assist（E310–E312、E323–E325）

- **T1 术语前缀（E310）**：当前 target 光标前片段整体是当前段有效 TB `tgt` 的前缀时，在编辑根外显示只读 ghost，Tab 只补后缀；不写 contenteditable/model、不置 dirty、不写草稿、不写回。
- **T2 近形纠错（E311）**：仅当前段有效 TB hit 且 source term 存在于当前段原文时参与；目标术语 4–6 字允许编辑距离 ≤1、7 字及以上 ≤2、≤3 字不做；Tab 仅替换错误片段。前缀补全仍优先。
- **S1/S2 句级复用（E312）**：只读当前会话里已加载、已保存且未本地编辑的同文档较小段号行；最小句切与保守配对，完整源句归一化相等才复用；接受时经既有 token 映射保留可映射 Tag，无法映射的 Tag 跳过并提示。用户已确认 v1 安装版 E310–E312 通过。
- **v2 第一片 A+D（E325）**：当前目标句唯一对应源句时，输入候选译文的完整句前缀可显示 `句级续写`，Tab 只插入缺失后缀；未匹配的非空输入不回退整句。当前段有效 `TM` 命中且 `normalizeSentence(hit.src)` 等于当前源句时提供 `TM 精确命中`；非精确 TM 不显示。ghost meta 显示 `类型 · 来源 · 匹配原因 · Tab/Esc`；有 Tag 的候选不参与前缀续写。
- v2 仍是本地确定性规则：数据范围仅当前会话的当前段/tokens/选区、当前有效 hits 与当前文档已加载的已保存旧段；不使用模型、嵌入、LLM、云、网络、遥测或新持久化；B/C（模糊相似、更灵活对齐）仍仅离线评测，未启用。旧“相似句”面板未改。
- v2 合成评测集 60 条（日→中/中→日各 30）门禁：v1 基线 correct 40/60、正例覆盖 16/30、误报 6；v2 **60/60、正例覆盖 30/30、误报 0**。第一片实现 guard：`tests/test_inline_assist_core.js`、`tests/test_inline_assist.js`、`tests/test_inline_assist_v2_eval.js`。

### TM 命中与同文档跳转（E316–E321）

- E316/E317：未缓存段命中 loading 正确收尾；同文档 TM 跳转改为真实 ensureSelected 路径，保留原行原列/滚动并显示单个 `← 回到先前段 #N` 按钮。
- E318/E319：同文档 TM 匹配优先使用命中可见 `hit.src`，symbols 派生的 `srcPlain` 只低优先级回退；返回按钮进入 `.segments` 阅读遮罩之上，不再几乎不可见。
- E320：命中显示省略换行空格而工作区 `srcLines` 拼入空格时，增加忽略空白第二遍匹配；不改变正常精确匹配顺序。
- E321：同 no+key 行对象被快照替换后仍收尾当前 loading；loading 中筛选不假空/不误报 0；未加载 TM 跳转按钮 busy/旋转、禁用并发并支持手动切段取消。

### 状态、确认与自动前进（E313–E315）

- E313：恢复 `statusSyncInFlight` / `statusRefreshSeq` / `detailSyncTimer` / `detailSyncInFlight` 声明；文档切换不继承上一文档状态，在途状态响应按文档代次隔离，保存成功采用 PUT 返回的 status 并强制刷新左栏。
- E314：确认自动前进后不再重建旧段编辑器；状态-only ack 原位更新状态文本，TMTB 命中加载保留旧列表并显示原位 loading，不再整块重建/抢焦点/覆盖已输入内容。
- E315：同 row 的旧 TM/TB 请求按代数隔离，迟到响应不污染新请求；远端失效后在途加载自动重启。
- E322：5000 字单段长文 TB 高亮/标点重绘采用平面偏移区间索引 + 二分查找，保留 Range fallback；合成基准与守卫见 `docs/PERFORMANCE.md`、`tests/test_term_overlap_index.js`。

## 验证

- 离线门禁：`python tests/run_all.py --full` **157/157 passed**；`python scripts/check_arch.py` PASS；Electron contracts **12/12 PASS**。
- inline assist v2 合成评测：`node scripts/eval_inline_assist_v2.mjs --mode v2` → correct 60/60、positiveHits 30/30、falsePositives 0、precision 1.0；v1 frozen baseline 保持 40/60。
- dev smoke：隔离 fixture 下 v2 句级复用、输入 `打开` 后只显示 `设置界面。` 的 `句级续写`、真实 Tab 后 tgt=`打开设置界面。`、dirty=true、ghost 隐藏；v1 术语/近形/句级与 Tag 映射另有 E310–E312 守卫。
- 打包安装版冒烟（2026-12-18）：从本范围 main 重新构建 sidecar 与 electron-builder 安装产物，在 fresh `LOCALAPPDATA` 的 `win-unpacked` 二进制上以合成数据抽测了 `句级复用`、真实输入→`句级续写`→Tab 和后缀不重复、以及源句完全相等的 `TM 精确命中`→Tab；**未运行 v2.5.0 Setup、未覆盖现有安装，也未跑完整 P0 矩阵**。
- P0：v2.4.1 latest 曾由用户安装版复核/验收；本版含 E313/E314/E321 等状态/确认相邻修复及 E325 inline assist，尚未在 v2.5.0 Setup 上完成真机复核。`docs/release-evidence.json` 记 `p0_latest_ready=false`、`channel=prerelease`，P0 evidence 为部分项 `partial`；稳定通道仍为 v2.4.1。

## 数据流向

- inline assist 只读取当前会话内存中的当前段/token/选区、当前有效 hits 与当前文档已加载的已保存旧段；只显示只读 ghost，Tab 通过既有编辑路径形成本地草稿。不新增持久化、localStorage 键、网络目的地或遥测；不读全文档/全局术语库/跨文档历史，不使用模型、嵌入或 LLM。
- 状态/确认/命中修复继续使用既有 memoQ API 与 bridge；同文档 TM 跳转沿用既有全文读取能力，没有新增外部目的地。
- 长段高亮只在内存中建立平面偏移区间与二分索引，不写文件；文档/测试记录只用段号、布尔、计数、长度/哈希与状态，不含真实 URL、GUID、项目名、正文或注释。
- 本轮未新增自动上传、第三方 API 或日志中的敏感正文。

## 未覆盖与已知边界

- 未在本版 v2.5.0 Setup 上完成全新的安装与完整 P0/N1–N24 真机矩阵；上线前须按 `docs/SMOKE.md` E310–E325 补复测，通过后再单独评审是否提升 `latest`。
- E325 v2 安装版冒烟只抽测句级复用、整句前缀续写、TM 精确命中三条主路径；IME、退格重算、带 Tag 前缀边界、多句歧义等其余清单仍只有离线 controller 守卫，未逐个在 Setup 手测。
- v2 的 B/C（模糊相似、更灵活句级对齐）仍仅离线评测，不属本版可用功能。
- E307 启动首屏短暂显示前窗口（骨架未出现）仍是自 v2.4.1 延续的已知问题，用户已接受，不阻塞本版。
- macOS 本轮不构建、不等待；只发布 Windows x64 Setup。

## 安装包

- Windows Setup 由 `v2.5.0` tag 触发的 Windows workflow 构建并附加资产；Release body 由本说明与 CI 生成的 installer checksum 组成。本版 channel=`prerelease`，不替代 v2.4.1 latest。
