# Serapi

**少切几次窗口，多翻一句。**

Serapi 是 Windows 上的桌面程序，配合 memoQ WebTrans 使用。它是独立程序，不是浏览器插件。段列表、原文、译文、翻译记忆、术语和检查结果都在一个窗口里，翻完一段不用再找窗口。

[下载 Windows 版](https://github.com/Mameko230/serapi/releases/latest) · [三步开始](#三步开始) · [它解决什么问题](#它解决什么问题)

免费 · 开源（MIT） · v2.5.7 · Windows 10/11

![Serapi 工作区（演示数据）](assets/serapi-demo-2.5.7.png)

▶ [功能宣传片（80 秒，1080p，lo-fi 配乐，无旁白）](assets/serapi-preview-2.5.7.mp4)

> Serapi 是非官方第三方工具，与 memoQ Zrt. 没有关联，也未获其授权。memoQ 是其所有者的商标。Serapi 不绕过 memoQ，保存、确认和拒绝仍走 memoQ 的流程。

## 它解决什么问题

翻译本身不慢，慢的是一天里反复做的小事：

- 看一眼原文，再去找译文和术语。
- 数一数这一段有几个 Tag，确认有没有漏。
- 翻完一段才发现字数超了，或者该用的词没用上。
- 想查一个词，得先离开这一段，打开词典或搜索，再找回来。

每件都不难，但一天下来，注意力被切得很碎。

Serapi 把它们放进同一个窗口：段列表在左边，原文和译文在中间，翻译记忆、术语和检查结果在右边。不用记着哪个面板在哪，也不用反复切换。

## 一个窗口，翻完一段

左中右三栏，正在翻的这一段始终在中间一栏。

- 长文档可以按段号直接跳过去，也可以按状态或原文、译文筛选，几个条件还能一起用。
- 点开一段就能改，保存、确认、拒绝都在同一个地方。
- 按 `Ctrl+Enter` 保存并确认，受理后跳到下一段；界面会先显示「待核验」，读回状态后才算确认，没成功会告诉你。
- 需要回到 memoQ 网页时，按 `Ctrl+Shift+W` 切过去；在连接页或 memoQ 网页按 `Esc` 返回工作区。

## Tag 不用再猜

Tag 会显示成看得懂的样子：换行直接换行，颜色、粗体、占位符等 Tag 会按项目规则显示成行内小标签。

- 按 `F9` 插入原文里还缺的下一个 Tag；已经补够的不会多插。
- 每个项目可以设置哪些 Tag 当作换行、哪些当作占位符、哪些不用显示。
- 设了颜色的 Tag 会按项目里设定的颜色显示。
- 译文里出现了原文没有的 Tag，会直接标红提醒。

![Tag 在编辑器里显示成行内小标签，部分检查提示直接标在行内（演示数据）](assets/serapi-editor-2.5.7.png)

## 边翻边检查，不用等到最后

每写完一段，Serapi 会检查当前段里容易漏的地方：

- 字数、行数有没有超过限制；
- Tag 数量和原文对不对得上；
- 原文里的数字，译文里有没有漏掉或多出来；
- 该用的术语，译文里有没有用上。

检查只提醒，不会自动改你的译文。用不上的规则可以逐条关掉。检查只针对当前段，不检查 Tag 位置，也不跨段核对术语。

![右侧的「QA」页签列出当前段的两个数字问题（演示数据）](assets/serapi-rail-2.5.7.png)

## 查词、查翻译记忆、查术语，不用离开这一段

- 翻译记忆和术语就在右边，双击或按 `Ctrl+1…9` 插入。
- 按 `Ctrl+K`，看看这个词以前在哪些句子里出现过；可以只插一部分，也可以插入整条。
- 安装可选的日中词典后，选中一个日语词，右边会显示中文释义；常见变形会先还原成原形。
- 按 `Ctrl+D` 打开收藏窗口，把选中的词存进本机的个人词库；以后查这个词，会先显示你存的内容。
- 右上角的「相似句」会列出同一份文档里句式相近的句子，可以直接跳过去对照。

本地词典、草稿和个人词库只存在这台电脑上。翻译记忆和术语的查询会发给你自己的 memoQ 服务器，和网页版一样。

## 按你的习惯来

- 界面有纸白、雾青、石墨三种配色；编辑器可以跟随界面配色，也可以单独选一种。
- 字号 12–28、界面字号、文字对比度、标点显示、背景图片、面板透明度，都在设置里调。
- 切换段落自动保存草稿；`Ctrl+S` 只保存，`Ctrl+Enter` 保存并确认。
- 勾选「记住上次打开的文档及所在段」后，重开会回到上次那一段；不勾选就不记。
- 第一次打开填自己的 memoQ 地址，之后可以随时换；地址只存在本机。

## 适合谁

如果你每天在 memoQ WebTrans 里翻译带 Tag 的游戏文本或日语项目，或者要在长文档里反复对照术语，Serapi 能省下不少切换和查找的时间。

如果你只是偶尔改一两句，memoQ 网页本身可能就够用。

它不替代 memoQ，也不改变你的项目流程。账号、项目、确认和交付方式都不变，只是多了一个更顺手的窗口。

## 三步开始

1. **下载并安装**：打开[下载页](https://github.com/Mameko230/serapi/releases/latest)，下载最新的安装包运行。
2. **连接你的 memoQ**：第一次打开时，填入你的 memoQ WebTrans 地址（形如 `https://your-server/memoqweb`），然后登录。
3. **打开文档，开始翻译**：点开一段，就可以开始翻。

> 目前只提供 Windows 安装版（Setup）。词典是可选的：安装时可以勾选日中词典，不勾选也能正常翻译。想用自己的 StarDict 词典（进阶用法，可跳过）：把同名的 `.ifo`、`.idx`、`.dict` 文件放进 `%USERPROFILE%\.serapi\dictionaries\<词典名>\`。

## 你可能会问

**收费吗？**
免费、开源，以 MIT 许可证发布。

**会把我的译文或项目内容传到别处吗？**
不会经过 Serapi 的服务器，也不会传给第三方。本地词典、草稿和个人词库只存在这台电脑上；翻译记忆和术语的查询会发给你自己的 memoQ 服务器，和网页版一样。Serapi 没有中转服务器，也不做统计；Serapi 每次启动时会自动检查一次更新，只访问 GitHub 的公开接口，不携带任何项目内容。

**会替代 memoQ 吗？**
不会。Serapi 不绕过 memoQ，也不另外保存一套项目。保存、确认和拒绝仍然走 memoQ 的流程。

**需要装 Python 吗？**
用安装包不需要。只有从源码运行才需要。

**支持哪些 memoQ 编辑器？**
只支持新版的 memoQ WebTrans 编辑器。旧版编辑器不再支持。

**词典要另外装吗？**
词典是可选的。安装时可以勾选日中词典；不装也不影响翻译、术语和翻译记忆。

**支持哪些系统？**
目前提供 Windows 10/11 的安装包。macOS 版还在测试，没有正式下载。

## English summary

Serapi is a Windows desktop app for memoQ WebTrans. The segment list, source and target text, translation memories, terminology, and quality checks all live in one window, so you can work on a segment without switching back and forth. It uses your own memoQ server and account and does not replace memoQ. Free and open source (MIT).

[Download for Windows](https://github.com/Mameko230/serapi/releases/latest)

Serapi is an unofficial third-party tool, not affiliated with, authorized by, or endorsed by memoQ Zrt. memoQ is a trademark of its owner.

## 开发与源码

**Electron 是唯一主线**：Electron 宿主 + `bridge/` 页面桥接 + Python sidecar + workspace 本地 UI。PyQt6 / 1.x 已退役，不再维护；历史文档仅用于追溯。

- 普通用户：直接下载安装包，不需要安装 Python。
- 开发者与贡献者：先看 [docs/README.md](docs/README.md)（文档入口），再按需读 [AGENTS.md](AGENTS.md)、[docs/AGENT_CHECKLIST.md](docs/AGENT_CHECKLIST.md)、[docs/PR_COLLABORATION.md](docs/PR_COLLABORATION.md)、[docs/MODULE_GOVERNANCE.md](docs/MODULE_GOVERNANCE.md)。
- 项目边界、开发计划和测试说明：[CONTRIBUTING.md](CONTRIBUTING.md)、[docs/PR_COLLABORATION.md](docs/PR_COLLABORATION.md)、[docs/BACKLOG.md](docs/BACKLOG.md)、[docs/SMOKE.md](docs/SMOKE.md)。
- 待做需求清单：[docs/BACKLOG.md](docs/BACKLOG.md)。
- 桥接与页面结构：[docs/design/BRIDGE_CONTRACT.md](docs/design/BRIDGE_CONTRACT.md)。

## 开发环境

要求 Windows 10/11（macOS 也能启动，但本轮不发布 macOS 包）、Node.js 22 或更高、Python 3.14 或更高。

```powershell
# 1) Python sidecar 开发环境
python -m venv .venv314
.venv314\Scripts\python -m pip install -r requirements.txt

# 2) Electron 依赖与 bridge bundle
cd electron
npm ci
npm run build:bridge

# 3) 启动开发版
npm start
```

开发模式默认使用仓库根目录的 `.venv314` 启动 sidecar；如果使用其他 Python，可显式设置：

```powershell
$env:SERAPI_PYTHON = "C:\path\to\python.exe"
npm start
```

只有做发布包时才需要 PyInstaller 和 sidecar 可执行文件：

```powershell
npm run build:sidecar
npm run dist
```

配置目录为 `~/.serapi/`（配置、草稿、个人词库、Tag 规则）。首次启动会从旧目录 `~/.memodesk/` 自动迁移 app.json、草稿和个人资产，不覆盖已有新数据。

## 提交前门禁

```powershell
python scripts/check_arch.py
python tests/run_all.py --full
cd electron && npm test
```

验证数字以最近一次 `tests/run_all.py --full`、Electron `npm test` 与 CI 输出为准，本文不重复维护易漂移计数。PR-only：所有改动开 PR，不直接 push `main`；新功能/修复必须在同一个 PR 更新 `docs/UNRELEASED.md`。

## 打包隐私

发布包不会包含开发机的 Chromium profile、memoQ 登录 Cookie、服务器 URL 或项目内容。构建前会清理 `node_modules/electron/dist` 中的 `SerapiSession` 等本地 profile，并在打包后校验 `dist/win-unpacked` 不含 `Cookies`、`Local State`、`Preferences` 等用户数据文件。

## 快捷键

| 快捷键 | 作用 |
|---|---|
| Ctrl+S | 只保存当前段 |
| Ctrl+Enter | 保存并确认，跳到下一段 |
| Ctrl+K | 语词检索 |
| Ctrl+D | 打开个人词库的收藏窗口 |
| Ctrl+G | 按段号跳转 |
| Ctrl+1…9 | 插入列表中第 N 条翻译记忆或术语 |
| Ctrl+E | 添加 memoQ 术语 |
| Ctrl+Q | 快速添加术语 |
| Ctrl+Shift+F | 打开原文/译文筛选 |
| Ctrl+Shift+W | 在工作区和 memoQ 网页之间切换 |
| Shift+Enter | 拒绝当前段 |
| F9 | 插入下一个缺失的 Tag |
| Esc | 关闭当前面板；在连接页或 memoQ 引擎页返回工作区 |

## 测试

日常改动先跑快速子集，提交前/发版前再跑全量：

```bash
python tests/run_all.py --fast
python tests/run_all.py --full
```

只跑受影响测试：

```bash
python tests/run_all.py --only test_i18n.py --only test_workspace_lines.py
```

Electron 端契约测试：

```bash
cd electron
npm test
```

测试全部离线，不访问 memoQ，不使用真实项目内容。分层规则、改动到测试的映射见 [docs/PR_COLLABORATION.md](docs/PR_COLLABORATION.md) §10。

## 架构概览

> 技术细节主要在开发文档中；这里保留入口，方便接手代码的人快速定位。

- 桌面主程序：`electron/main.js`、`electron/preload.js`、`electron/workspace/`。
- 页面桥接：`bridge/bridge.js` 与 `bridge/*_api.js` / `bridge/*_model.js`。
- Python sidecar：`electron/sidecar.py`，只依赖 `serapi_shared/`，不带 PyQt。
- 行模型/写回/查询：`electron/workspace/app.js`、`bridge/rows_api.js`、`bridge/segment_api.js`、`bridge/row_ops.js`。
- 打包与 i18n：`electron/`、`i18n/`、`scripts/check_i18n.py`。
- PyQt6 / 1.x 源码已归档，不在当前主线；见 `docs/archive/legacy-entry/PYQT6_RETIREMENT.md`。
- 术语模型与服务：`bridge/terms_model.js`、`bridge/terms_api.js`。
- 完整架构、拆分原则与模块职责见 [ARCHITECTURE.md](ARCHITECTURE.md)、[docs/design/BRIDGE_CONTRACT.md](docs/design/BRIDGE_CONTRACT.md) 和 [docs/MODULE_GOVERNANCE.md](docs/MODULE_GOVERNANCE.md)。

## 结构与拆分原则

- Electron 主进程只做窗口、IPC 和浏览器视图管理；页面逻辑放 `electron/workspace/`。
- workspace 新逻辑按 owner module 归属；切行会话与请求代际由 `row-switch-orchestrator.js` 负责，TM/TB 行关联、请求生命周期及术语当前行局部失效由 `hits-manager.js` 负责，术语成功结果不重建工作区，文档切换及 fallback rows 由 `document-switch.js` 负责，target 输入规范化与本地编辑反馈由 `editor-input.js` 负责，`electron/workspace/app.js` 只做组合根与 wiring，不承载新业务规则。
- `bridge.js` 只做页面门面；新 REST/状态/领域逻辑放 `bridge/*_api.js` / `bridge/*_model.js`。
- 新功能必须补独立测试；全量 `tests/run_all.py --full` 通过。
- 不允许提高 `tests/test_architecture_limits.py` 的行数上限；只能在拆分后下调。
- 页面选择器只能改 `bridge/page_rules.json`，并同步 fixture。

## 隐私与安全

- 不收集遥测，不自动上传项目内容。
- 更新检查只访问 GitHub 公开接口；只提示版本和说明，不自动下载。
- 读写通过 memoQ 页面自己的接口；确认、拒绝和写回仍走 memoQ 的流程。
- 本地词典与个人词库镜像存放在本机 `~/.serapi/`；旧版 `~/.memodesk/` 数据首次启动自动迁移，不会上传。未保存的草稿与项目 Tag 规则保存在本机 Chromium profile 的 `localStorage`。
- “记住上次打开的文档及所在段”默认不勾选；显式勾选后才会在本机 `localStorage` 保存完整文档 URL（含服务器 origin、项目/文档 GUID），并按 canonical 文档 hash 保存段记忆；项目 Tag 规则也以 hash 项目键保存，落盘不含真实 `origin|projectGUID` 明文。
- 在连接页取消“记住上次打开的文档及所在段”或移除已保存服务器，会清除上次文档地址、段记忆与项目 Tag 规则（不删除未保存草稿）。`设置 → 术语与记忆 → 清除本机文档痕迹` 需显式确认，确认后会同时删除上述数据与全部本地草稿（含未保存译文）；不会退出登录，也不会删除词典、服务器列表或其他设置。
- 清理登录态、退出登录或 Chromium profile 迁移**不会**清除 `localStorage` 中的上述文档数据；需要清除文档痕迹时请使用上面的设置入口。导出的日志、截图或排障信息仍须人工检查。

## Code signing policy

Windows 签名政策、角色与审批边界见 [Code signing policy](docs/release/CODE_SIGNING_POLICY.md)。目前没有已确认的 SignPath 签名资格；获批并产出真实签名回执前，发布包不会声称已签名。

## 已知限制

- 只在 Windows 10/11 上验证；macOS 版还在测试，未提供正式下载。
- 桥接依赖 memoQ WebTrans 页面结构；memoQ 升级后可能需要更新选择器规则。
- 新版页面的上下文/注释/字数限制来自预览 HTML；解析不到时显示“新版不提供/—”，不会伪造 ID。
- 实时检查只检查当前段：数字、Tag 差额、全半角数字、术语、行长/行数；不检查 Tag 位置，也不跨段比较术语。
- memoQ WebTrans 新版不提供术语删除接口，Serapi 不显示删除入口，请到 memoQ 自己的术语库界面删除。
- 结构操作（lock/clear/split/join）已有接口，但 UI 入口尚未开放。

详见 [docs/LIMITATIONS.md](docs/LIMITATIONS.md)。

## 发版前流程（固定）

1. `python tests/run_all.py --full` 全绿。
2. 检查打包清单与 `docs/RELEASE_CHECKLIST.md`。
3. 在打包安装包上跑 `docs/SMOKE.md`。
4. 改 `serapi_shared/version.py` 的 `APP_VERSION`，提交，打同名 tag 推送。
5. CI 自动构建 Windows Setup 并附到 GitHub Release。

## License

MIT，见 [LICENSE](LICENSE)。
