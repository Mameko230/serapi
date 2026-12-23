# ADR-0027: Dictionary view 模块边界（retro-ADR）

- Status: accepted
- Owner: workspace-dictionary
- Date: 2026-12-23
- Supersedes: none
- Amends: none

## Context

词典右栏卡片查询、选中词防抖与 `#openDict` 原本散落在 `app.js` 与 `filter-glue.js`；“查看全部”只重查选区，没有完整词典状态。E372 需要真实多来源/同来源多词条、加载/空/错、逐条长释义展开与弹层焦点管理。把该 UI 状态继续塞进 4,300+ 行的 `app.js` 会扩大组合根并混淆词典查询与 P0 编辑/写回状态。PR #314 新增 `dictionary-view.js` 并完成 module graph、index、module-owners、FEATURE_GUARD、测试与文档登记，但初版未按模块治理第 9 节先写 ADR；本 ADR 为发布前审计补齐的 retro-ADR。

## Decision

### 1. 唯一 owner：workspace-dictionary

- `electron/workspace/dictionary-view.js` 拥有：
  - 右栏词典卡片查询（个人库优先、`dictionary.query`、旧版卡片文案与错误/空/n 个词库提示）；
  - 完整词典弹层的请求代次（`dictLookupSeq` / `overlaySeq`）、当前词、来源、加载/空/错/重试态、候选词、长释义逐条展开状态与焦点/关闭行为；
  - 纯词条解析 helper `parseEntry` / `splitSourceLabel`（测试可用）。
- `styles.css` 的 `/* module: dictionary-view (owner: workspace-dictionary) */` 段拥有弹层样式；`index.html` 拥有 `#dictOverlay` 静态结构；`filter-glue.js` 只把 `#openDict` 接到 `openDictionaryAll()`。
- 不拥有 canonical Segment/Tag/store、草稿、写回/确认/状态、个人库写入或词典配置；不修改 `dictionary.add` / 个人库文件。词典内容由本机 `serapi_shared.assets.DictionaryService` 经 sidecar 提供。

### 2. 显式 deps 与单向接线

- 公开 `window.SerapiDictionaryView = { create, parseEntry, splitSourceLabel }`；`create(deps)` 只消费显式注入的：
  `document, window, esc, toast, currentLookupWord, localPersonalLookup, rememberAssetQuery, getUiConfig, getHost`。
- 不读取 `app.js` 内部变量、不引用其他模块内部状态、不反向依赖 app.js。`currentLookupWord` 仍由 app.js 提供用于“当前卡片无词时”的回退。
- `app.js` 是组合根：脚本底部显式 `window.SerapiDictionaryView.create({...})` 构造；只保留一行壳函数 `lookupSelectedWord` / `openDictionaryAll`；`initDictionarySelection`（选中词 220ms 防抖与双击）保留在 app.js 作为既有接线。新的业务逻辑不得回到 app.js。
- 数据流：只调用本机 sidecar `dictionary.query`（读取本地词典；无网络、无新增遥测/持久化/日志正文）；用户词条文本只经 `esc` 转义进入 DOM；`aria-live`/`dir=auto` 处理动态文本。
- 查询上限：sidecar 的 `dictionary.query` 返回全部命中来源与每个来源的全部词条（E372 移除 `entries[:2]` / `hits[:3]` 截断）；显示层不合并或丢弃同一来源的多条词条。

### 3. 兼容性与回滚

- `text_tone`、`show_dict_card`、个人库路径迁移等既有配置不变；本模块不新增持久化 key。
- 回滚：删除 `dictionary-view.js`、弹层 HTML/CSS 段与其 module-graph/index/module-owners/FEATURE_GUARD 登记，把卡片查询、`#openDict` 与选中词逻辑恢复为 E372 之前的 `app.js` 实现；无数据迁移。
- 该边界触及 P0 只读字典查询，不改写回/确认/权限/存储；加入 `module-owners.json` 作为 p0=false 的可追踪 owner。

## Consequences

- 完整词典状态与卡片查询集中到可独立测试的模块；`app.js` 从 4,313 降至 4,270 行（预算 4,318），仅保留组合根与一行委托。
- 新弹层样式与玻璃/主题 token 同步，由 `tests/test_dictionary_view.py` 静态守卫；词条解析由 `tests/test_dictionary_view.js` 覆盖（通用格式/Tomoshi/个人库/未知格式）。
- 多出来一层 deps 契约：`module-wiring-contract.js` 校验 `Serapi*.create({...})` 的实参完整性；未来新增依赖必须显式加入 `create(deps)` 并更新测试。
- 失败归属：sidecar 不可用/查询失败在弹层错误态显示并提供重试；个人库读取失败仍回退本机词典查询；不把词典错误扩散到编辑器/写回。

## Guards

- `tests/test_dictionary_view.js`：`parseEntry` / `splitSourceLabel`（含 Tomoshi 6 义项、かける note、个人库、未知格式）。
- `tests/test_dictionary_view.py`：多来源/同来源多词条、无编号/无来源颜色、加载/空/错、玻璃 token、sidecar 不截断、`#openDict` → `openDictionaryAll` 接线。
- `electron/tests/workspace-contract.js`、`electron/tests/packaging-contract.js`、`electron/tests/module-wiring-contract.js`、`tests/test_app_wiring_only.py`。
- `docs/FEATURE_GUARD_INDEX.md` E372；`docs/SMOKE.md` E372/E373；`docs/SMOKE_RESULTS.md` E372；`docs/module-owners.json` 的 `dictionary-view`（p0=false，owner `workspace-dictionary`，tests/smoke E372）。
- 本 ADR 由 #314 发布前合规审计补齐（2026-12-23）；E372 的 dev/harness 与安装版复测以 `SMOKE_RESULTS`/release evidence 为准。
