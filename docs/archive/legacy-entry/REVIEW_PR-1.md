# PR #1 审查：macOS arm64 support for the Electron host

- PR：<https://github.com/Mameko230/serapi/pull/1>（作者 `guanwei-xd`，head `feat/macos-electron`，base `electron-migration`）
- 审查基线：远端 `origin/electron-migration` = `4c2b217`（**与 PR 的 base.sha 相同**）；本机 `electron-migration` = `a862eb7`，比远端多 61 个**未推送**提交
- 审查结论：**方向正确，实现细致，但不能按现状合并**。本机未推送的 61 个提交重写了 `main.js` / `package.json` / `docs/SMOKE.md`，一旦推送这个 PR 立刻变陈旧；另有 7 处代码级与 4 处 macOS 语义级问题。
- 审查方式：静态审查 + 在 Windows 上实跑 PR 新增的 `platform-paths.js` 契约（PASS）与其 Windows 不兼容的那条断言（FAIL）；git 装好后用 `git merge-tree` 实测了合并冲突面（不落工作区）。无 macOS 机，真机项一律标 ☐。
- 快照说明：审查期间该仓库仍有并发改动（`docs/SMOKE.md`、`docs/PARITY_GAP.md` 在审查过程中被写入，HEAD 也从 `882b7c3` 前进到 `cc5804d`），本文以 2026-11-29 00:22 起读到的内容为准。

---

## 0. 值得保留的部分

这三样是本次 PR 的真正价值，rebase 时不要丢：

1. **把平台差异收敛成纯函数模块** `electron/platform-paths.js`。`main.js` 无法离线启动，只有把 `process.platform` 分支抽出来，才能进 L0（`node tests/platform-paths.test.js` 在本机 Windows 上 **PASS**，已实测）。这是本 PR 最该被固化的思想。
2. **sidecar 按平台命名 + `path.delimiter` + `python -m PyInstaller`**。原来写死 `Scripts\pyinstaller.exe` 和 `;`，是真实的跨平台缺陷。
3. **`activate` 唤回隐藏窗口**（真机 M5 缺陷的根因判断准确），以及把 `second-instance` 保持基线不变的那个决定——独立复核指出的问题被正确吸收。

---

## 1. 阻塞项（合并前必须处理）

### B1 「漂移」来自本地未推送的 61 个提交，不是贡献者的问题

装上 git 后核实（2026-11-29 00:55）：

- 远端 `origin/electron-migration` = **4c2b217**，与 PR 的 base.sha 完全相同 → **PR 在 GitHub 上并不陈旧**，贡献者是对着最新远端 tip 开发的。
- 本地 `electron-migration` 比远端多 **61 个未推送提交**（含本文落库的 `a862eb7`），重写 `main.js` / `package.json` / `SMOKE.md` 的提交都在里面。
- 之前引用的 `origin/... = 7061d4b` 是过期的 remote-tracking 引用，不代表远端真实状态。

因此真实风险是：**这 61 个提交一旦推送，这个 PR 立刻变陈旧**。建议顺序：先推本地工作（或先把 PR 合到 `4c2b217` 再 rebase 本地），再让贡献者 rebase。

rebase 后要动哪些文件，已用 `git merge-tree --write-tree HEAD pr/1` 实测（不落工作区），冲突 4 个：

```text
electron/main.js
electron/package.json
docs/SMOKE.md
electron/HANDOFF.md
```

其余文件（`electron/tests/host-contract.js`、`docs/electron-migration.md`、`docs/LIMITATIONS.md`、`docs/SMOKE_RESULTS.md` 等）可自动合并。

具体每个落点被重写成什么样：

| PR 的落点 | 现状 | 位置 |
|---|---|---|
| `app.setPath('userData', …)` + Windows 专属开关 | 已加 `chooseSessionDataDir()`（sessionData 用 `process.execPath` 旁目录） | [electron/main.js:27-56](../../../electron/main.js#L27-L56) |
| `FALLBACK_LOCK` | 仍存在，但单实例已升级为 `requestSingleInstanceLock` + PID 锁 + **命名管道仲裁** | [electron/main.js:79](../../../electron/main.js#L79)、[:108-154](../../../electron/main.js#L108-L154) |
| 打包 sidecar 路径 | 结构仍在，但周边多了 cookie 快照、tab strip | [electron/main.js:634-675](../../../electron/main.js#L634-L675) |
| 托盘 | 加了「检查更新」、`tray.on('click')` 显隐 | [electron/main.js:694-720](../../../electron/main.js#L694-L720) |
| `docs/SMOKE.md` | **已被整体重写成散记**（只剩 `FINAL_PACKAGE_SMOKE` / `PACKAGED_RETURN_TB` 两段），PR 要插入 M1–M7 的 N1–N29 表格已不存在 | [docs/SMOKE.md](../../SMOKE.md) |

下表说明的是**语义**冲突，不是文本冲突——文本冲突 git 会告诉你，语义冲突不会（例如 macOS 上 `sessionData` 到底该走 `userData` 还是 exe 旁目录，只能人来定）。

因此 PR 中「`tests/run_all.py --full` 75/75」「`npm test` 4/4」是 `4c2b217` 上的数字，rebase 后必须重测，不能沿用。

### B2 `package.json` 的 `test` 行会静默丢掉一个契约

PR 改后的脚本是：

```
node tests/host-contract.js && node tests/platform-paths.test.js && node tests/sidecar-contract.js && node tests/packaging-contract.js
```

但基线现在有 5 个契约文件，且 `test` 显式列了 `workspace-contract.js`（[electron/package.json:9](../../../electron/package.json#L9)、[electron/tests/workspace-contract.js](../../../electron/tests/workspace-contract.js)）。按 PR 的文本合并，**`workspace-contract.js` 会从门禁里消失**，而且不会有人发现——这正是「守卫被静默移除」的典型。rebase 时必须保留：

```
node tests/host-contract.js && node tests/platform-contract.js && node tests/sidecar-contract.js && node tests/workspace-contract.js && node tests/packaging-contract.js
```

（顺带把 `platform-paths.test.js` 改名为 `platform-contract.js`、输出 `PLATFORM_CONTRACT: PASS`，与现有四个契约的命名/输出对齐——否则「到底跑了几个契约」这种问题会在每次评审里重来一遍。）

### B3 冒烟账本已被改成散记，M1–M7 无处落地

`docs/SMOKE.md` 已经不是 PR 打补丁时那份 N1–N29 表格，现在只剩两段散记（`FINAL_PACKAGE_SMOKE`、`PACKAGED_RETURN_TB`），没有任何 E 系列段落。而 [docs/BUGS.md:35-53](../../BUGS.md#L35-L53) 里 Electron 段的守卫全部指向 `docs/SMOKE.md` 的 `E1`/`E3`/`E4`/`E5`/`E9`/`E10`——这些段落已经不在文件里了（这是既有债务，不是本 PR 造成的）。

PR 的补丁是把 M1–M7 插到 N1–N29 表格之后、并把「发布判定 / 回报模板」重排为第 5、6 节；这个上下文整段都不存在，`git apply` 必然冲突。

建议顺序：先在基线把 Electron 冒烟段（E 系列）重建出来，PR 再把 macOS 项作为 `E11–E17` 或独立 `M` 段挂上去，并同步 `BUGS.md` 的交叉引用。

---

## 2. 代码缺陷

### C1（严重，已在 Windows 上实测失败）启动器的执行位断言不可跨平台

[electron/tests/packaging-contract.js](../../../electron/tests/packaging-contract.js) 新增：

```js
assert.ok(fs.statSync(launcher).mode & 0o111, 'macOS launcher is executable');
```

Windows 上 `fs.statSync` 对普通文件固定返回 `0o100666`，`& 0o111 === 0`，`assert.ok(0)` 直接失败。实测：

```
mode oct: 100666  exec-bit: 0  assert-ok-passes: false
```

也就是说：**这位贡献者在自己 macOS 上跑绿的门禁，在维护者唯一的 Windows 验证机上必红**。而 PR 的整个卖点就是「不破坏 Windows 基线」。

修法（保持语义、跨平台）：

```js
if (process.platform !== 'win32') {
  assert.ok(fs.statSync(launcher).mode & 0o111, 'macOS launcher is executable');
}
assert.match(fs.readFileSync(launcher, 'utf8'), /^#!\/bin\/bash/, 'launcher declares a bash shebang');
```

执行位在 Windows 上本来就没有意义（git 的 `core.filemode=false`，见 `.git/config`），真正该守的是「文件在 + 有 shebang」；执行位只在 POSIX 上断言。

### C2 `host-contract.js` 用字符串切片定位 handler，脆弱且误导

```js
const handlerBody = (name) => {
  const after = main.split(`app.on('${name}'`)[1] || '';
  return after.split("app.on('")[0];
};
```

- 依赖 `app.on('` 的精确定文本。一旦改成双引号、或包一层 helper（`registerLifecycle('activate', …)`），`[1]` 为 `undefined` → 空串 → 断言失败，但报错信息会指向「activate 没有 showWindow」，与真实原因（切不到）无关。
- 遇到 handler 内再注册 `app.on(` 会被提前截断。

建议把这个决策抽成纯函数，直接单测，而不是正则切源码：

```js
// platform-paths.js 或 lifecycle.js
function resolveActivateAction({ windowCount }) {
  return windowCount === 0 ? 'create' : 'show';
}
```

然后 `assert.equal(resolveActivateAction({ windowCount: 0 }), 'create')`、`assert.equal(resolveActivateAction({ windowCount: 1 }), 'show')`。既守住真机 bug，又不再依赖源码排版。

### C3 `build-sidecar.cjs` 删掉了 PyInstaller 预检，Windows 报错质量退化

基线在 [electron/scripts/build-sidecar.cjs:13-16](../../../electron/scripts/build-sidecar.cjs#L13-L16) 先检查 `pyinstaller.exe` 是否存在，报错是 `pyinstaller not found: …`。PR 改为 `python -m PyInstaller`，只剩 Python 解释器检查；Windows 上 venv 有 python 但没装 PyInstaller 时，用户看到的是 Python 的 `No module named PyInstaller` 堆栈。

修法：保留解释器检查，再加一次 `spawnSync(python, ['-c', 'import PyInstaller'], …)`，失败时打印可复制的安装命令（`.venv314\Scripts\python.exe -m pip install pyinstaller`）。

### C4 `isExecutablePath` 放宽了 `SERAPI_PYTHON` 的失败时机（相对基线的行为变化）

[electron/main.js:648-653](../../../electron/main.js#L648-L653) 由 `if (!fs.existsSync(python))` 改成 `if (isExecutablePath(python) && !fs.existsSync(python))`。于是 `SERAPI_PYTHON=py`（裸命令名）跳过了存在性检查，失败推迟到 spawn 时的 `ENOENT`。

这在 macOS 上是有意为之（`python3` 在 PATH 上），但 PR 正文写的「Windows 侧无行为改动」不成立。要么在 PR 里声明这是刻意的行为变更，要么 Windows 保持基线的严格检查：

```js
if (process.platform === 'win32' ? !fs.existsSync(python) : (isExecutablePath(python) && !fs.existsSync(python))) { … }
```

### C5 打包 sidecar 缺失时不再回退 dev python（同样是 Windows 行为变化，未声明）

基线：`if (packagedExe && fs.existsSync(packagedExe)) { … } else { dev 分支 }`。PR 改成打包态直接 `return`。改进是对的（打包产物里不可能有 dev python），但这是行为变更，PR 正文「Windows 由基线逐字节不变」的表述需要收窄为「打包完整时不变」。

### C6 「逐字节相同」的说法强于实际守卫

PR 正文说 `second-instance` 与基线「逐字节相同」，但守卫只断言 handler 体里出现 `showWorkspace()`。措辞应收为「`second-instance` 行为保持基线（由 host-contract 断言）」，避免下一轮 review 误以为存在字节级对比。

### C7 `start-serapi.command` 与真实使用方式不符

[start-serapi.command](../../../start-serapi.command)：

```bash
BIN_DIR="dist/mac-arm64"
if [ ! -x "$BIN_DIR/Serapi.app/Contents/MacOS/Serapi" ]; then … fi
if [ ! -d node_modules ]; then npm ci --no-audit --no-fund || exit 1; fi
exec "$BIN_DIR/Serapi.app/Contents/MacOS/Serapi"
```

- 启动的是**已构建**的 `.app`，却要求 `electron/node_modules`（`npm ci` 还会顺带重装、需要网络）。这段是死代码且有副作用，建议删掉。
- `dist/mac-arm64` 写死。x64 是 `dist/mac`、universal 是 `dist/mac-universal`；既然只支持 arm64，至少把目录名提成变量并在找不到时列出候选路径。

---

## 3. macOS 语义缺口（rebase 时必须补，且必须真机）

这四条不是「代码写错」，而是**基线在 4c2b217 之后新增的代码与 macOS 不兼容**，PR 作者当时不可能看到，rebase 时必须处理，否则 mac 包会在这些地方出问题。

### M1 `sessionData` 会写进 `.app` 内部（最严重）

[electron/main.js:35-49](../../../electron/main.js#L35-L49)：

```js
const candidate = override ? path.resolve(override)
  : path.join(path.dirname(process.execPath), 'SerapiSession');
```

打包后 `process.execPath` = `Serapi.app/Contents/MacOS/Serapi`，于是 Chromium 的 `Network/Cookies` 落在 `Serapi.app/Contents/MacOS/SerapiSession`：

- 改 bundle 内容 → 代码签名失效（现在未签名看不出来，一旦上 Developer ID/公证就会坏）；
- 覆盖安装/升级时整个目录被替换，登录态丢失——正好打脸 SMOKE M6「cookie 持久化」；
- 从只读 dmg 直接运行时 `mkdir` 失败 → 返回 `''` → 回落到 `userData`，行为在「安装后」和「直接跑 dmg」之间不一致。

macOS 必须单独分流（Windows 的 ACL 兜底逻辑保留）：

```js
if (process.platform === 'darwin') return path.join(USER_DATA_PATH, 'session');
```

并且 [docs/LIMITATIONS.md](../../LIMITATIONS.md) 里「macOS 的 Chromium profile 在 `~/Library/Application Support/Serapi`」这句只有在这个修法之后才成立。

### M2 菜单栏图标应该是 Template Image，不是彩色图标

Electron 官方 Tray 文档的 macOS 段落明确要求：*Icons passed to the Tray constructor should be Template Images*，且 `@2x` 要 144dpi、文件名遵循 `…Template@2x.png` 约定，否则系统不会自动反色、也不会用高密度图。

PR 现在的做法是彩色 `tray-mac-22.png` + `tray-mac-44.png` + 手工 `addRepresentation({ scaleFactor: 2 })`：

- 深色菜单栏下绿/黄标识对比度不足，选中态不会反白；
- 与系统图标的视觉语言不一致。

这里要和 PR 的「单一 artwork」叙事分开看：**Dock 图标和窗口内品牌必须同源（PR 对），但菜单栏必须是派生出来的单色剪影**。正确做法是从 `workspace/icon-a.svg` 再导出一份 alpha-only 的 `tray-mac-Template.png` / `tray-mac-Template@2x.png`，同一份源、两种用途，不构成「第三套 artwork」。

### M3 关窗隐藏后，从菜单栏唤回这条路没有验证过

[electron/main.js:713-716](../../../electron/main.js#L713-L716) 依赖 `tray.on('click')` 做显隐切换。Electron Tray 文档在 `mouse-up` 事件下明确写着：*This will not be emitted if you have set a context menu for your Tray using `tray.setContextMenu`, as a result of macOS-level constraints.* 也就是说 macOS 上「设了 context menu 的托盘」在鼠标事件层就已经和 Windows 不同；`click` 是否照常派发需要真机确认，不能按 Windows 的直觉假定。

结论：macOS 上「关窗 → 点菜单栏图标 → 窗口回来」这条路径**没有证据表明与 Windows 相同**。PR 修的 `activate`（Dock 重开）是对的，但托盘路径必须单列真机项，不能并入 M5 的「通过」。

### M4 单实例命名管道在 macOS 上是 Windows 语法

[electron/main.js:119](../../../electron/main.js#L119)：`const INSTANCE_PIPE = '\\\\.\\pipe\\serapi-single-instance';`

POSIX 上这串会被当普通路径处理：cwd 可写时真的会建出一个名字很怪的 unix socket 文件（污染目录）；不可写时 bind 失败 → 走 `finish(true)`（[:149-151](../../../electron/main.js#L149-L151) 的「pipe namespace 坏了也照常启动」）→ **仲裁静默失效**。不会崩，但这条 mac 分支 PR 从未覆盖（它写于这段代码之前）。

移植时改成：

```js
const INSTANCE_PIPE = process.platform === 'win32'
  ? '\\\\.\\pipe\\serapi-single-instance'
  : path.join(os.tmpdir(), 'serapi-single-instance.sock');
```

---

## 4. 文档与账本

### D1 真机 bug 修复没有登记 `docs/BUGS.md`（违反 AGENTS.md 规则 4）

M5 的「关窗后重开窗口不回来」是明确的真机 bug，PR 修了、也补了 `host-contract` 守卫，但没有在 [docs/BUGS.md](../../BUGS.md) 的 Electron 段加一行。仓库规则是「每个真机 bug 必须留下守卫**并登记 BUGS.md**」。应补：

| bug | 根因类别 | 守卫 |
|---|---|---|
| macOS 关窗后重新打开 App 窗口不回来 | 逻辑错误（`activate` 只在窗口数为 0 时建窗，而关闭只是隐藏） | `electron/tests/host-contract.js` 的 activate 断言 + `docs/SMOKE.md` M5 |

### D2 CHANGELOG 里的链接是断的

`CHANGELOG.md` 在仓库根，PR 写的是 `[SMOKE_RESULTS.md](../../SMOKE_RESULTS.md)` → 解析成 `/SMOKE_RESULTS.md`（404）。应为 `docs/SMOKE_RESULTS.md`。

### D3 M4 把「没测到」记成了「测过了」

`docs/SMOKE.md` M4 结果列写「☑ 用户真机」，而 `docs/SMOKE_RESULTS.md` 自己承认「本机构建未打 quarantine 标记，因此 Gatekeeper 拦截未触发」。Gatekeeper 路径根本没被触发，就是没验证。三层防线的核心就是不让「没测到」变成绿；这里应写 `☐ 待真机验证（quarantine 未触发，Gatekeeper 流程未执行）`。

### D4 README 的图标重生成步骤不可直接执行

[electron/README.md](../../../electron/README.md) 的 Icon assets 节给了 PyQt6 渲染片段，但 iconset 构造是散文（「build the iconset (16…512 plus @2x) and convert it」）。PR 自己说目的是「避免以后出现第三套 artwork」，而一次不可复制的生成流程正是第三套 artwork 的来源。应给成可直接粘贴的完整脚本（含 `mkdir Serapi.iconset`、`sips`/`iconutil` 调用），或干脆提交 `electron/scripts/build-icons.sh`。

### D5 既有债务提醒

`docs/BUGS.md` 里 E1/E3/E4/E5/E9/E10 指向的 SMOKE 段落已不存在（见 B3）。这不是本 PR 的锅，但它让「守卫位置」这一列失去可追溯性，建议在与本 PR 无关的独立提交里先修好。

---

## 5. 逐条评语与处理状态

这一节保留当时评审的原话，**状态列是合并后回填的**（2026-11-29）。贡献者已确认其中三处为自己
的缺陷并接受改法，其余按下面的结论处理。

| # | 评语 | 状态 | 处理说明 |
|---|---|---|---|
| 1 | `packaging-contract.js` 的 `fs.statSync(launcher).mode & 0o111` 在 Windows 上恒为 0（实测 `0o100666 & 0o111 = 0`），会让维护者机器直接红 | ✅ 已修 | 加 `process.platform !== 'win32'` 门控，Windows 侧改断言 shebang；资产存在性仍由原有断言覆盖 |
| 2 | `electron/package.json` 的 `test` 行丢了基线新增的 `tests/workspace-contract.js` | ✅ 已修 | 恢复为 host → platform → sidecar → workspace → packaging 全量 |
| 3 | `platform-paths.test.js` 应改名 `platform-contract.js`、输出 `PLATFORM_CONTRACT: PASS` | ✅ 已修 | 改名并改输出；`test_platform_guards.py` 会持续校验命名/顺序/输出 |
| 4 | `host-contract.js` 的 `handlerBody()` 用 `split("app.on('")` 切片太脆，建议抽 `resolveActivateAction({ windowCount })` 纯函数 | ⏳ 未做 | 现有断言已能守住 `activate` 回归；抽纯函数要改 `main.js` 结构，留作后续，不阻塞合并 |
| 5 | `startSidecar()` 用 `isExecutablePath(python) && !fs.existsSync(python)`，`SERAPI_PYTHON=py` 这类裸命令名不再快速失败 | ⏳ 未改 | 作者后续提交已把 win32 的 **默认路径** 收窄回基线；裸名仍跳过检查。属刻意的跨平台差异，待真机确认后再定 |
| 6 | `build-sidecar.cjs` 去掉 `pyinstaller.exe` 预检后，Windows 上只会看到 `No module named PyInstaller` | ✅ 已修 | 加 `python -c "import PyInstaller"` 预检，失败时打印可复制的安装命令 |
| 7 | `start-serapi.command` 启动已构建的 `.app` 却要求 `node_modules`（还会 `npm ci`），且写死 `dist/mac-arm64` | ✅ 已修 | 删掉 `npm ci`，改为依次探测 `mac-arm64` / `mac-universal` / `mac` |
| 8 | 菜单栏图标应为 Template Image（`…Template.png` + `…Template@2x.png`），彩色图在深色菜单栏不会反色 | 🔜 跟进分支 | 改 artwork 需要真机判断；已记入 `LIMITATIONS.md` 与 `SMOKE.md` M8，由贡献者出单色模板图 |
| 9 | `chooseSessionDataDir()` 用 `path.dirname(process.execPath)`，macOS 上等于写进 `Serapi.app/Contents/MacOS` | ✅ 已修 | macOS/Linux 改到 `<userData>/session`；Windows 保留 exe 旁目录（ACL 兜底）。M3 需在推送后复测 |
| 10 | `INSTANCE_PIPE` 是 Windows 语法，POSIX 下会被当普通路径 | ✅ 已修（换方案） | 没有改成 `os.tmpdir()` 的 socket，而是**限定 Windows 才启用管道选举**：POSIX 的 unix socket 文件在崩溃后会残留，下次启动会被误判成「已有实例」而直接退出，风险更大 |
| 11 | PR 修的是真机 bug，应按仓库规则补 `docs/BUGS.md` | ✅ 已修 | 已补 `activate` 那一行（现象 → 逻辑错误 → host-contract 断言 + SMOKE M5） |
| 12 | `CHANGELOG.md` 的 `[SMOKE_RESULTS.md](../../SMOKE_RESULTS.md)` 断链 | ✅ 已修 | 改为 `docs/SMOKE_RESULTS.md`，并更正守卫数量与 M1–M8 编号 |
| 13 | `docs/SMOKE.md` M4：quarantine 未触发 = Gatekeeper 未验证 | ✅ 已修 | 改为 ☐ 未验证；后续按贡献者的 `codesign` 证据细化了判定口径（见 D3 补充） |

---

## 6. 可固化进现有流程 / 测试体系的内容

按「收益 ÷ 成本」排序，前三条建议这次就做。

> **落地情况（2026-11-29）**：6.1–6.7 已全部落进仓库，不再是建议：
> `tests/test_platform_guards.py`（6.2 + 6.7）、`tests/platform_guard_allowlist.json`（存量欠账，只减不增）、
> `tests/test_process_guards.py`（6.4，`--selftest` 可离线自证；L0 里只提醒，严格模式 `--strict`，`.githooks/pre-commit` 可在提交时阻断）、`tests/run_all.py` 的 `FAST_PY`（两条守卫进 L0）、
> `.github/pull_request_template.md`（6.1）、`docs/AGENT_CHECKLIST.md` 第 7/8 节（6.3 / 6.5 / 6.6 / 6.7）、
> `docs/SMOKE.md` 结果口径（6.5）、`docs/BUGS.md` 说明（6.4）。

### 6.1 PR 模板加「分叉点 / 落后提交数」必填（成本最低）

`.github/pull_request_template.md` 已有模板，加两行即可：

```markdown
- 分叉点 commit：
- 提交时 base 分支 tip：（若落后 >10 个提交，请先 rebase 再请求 review）
```

**理由**：本次审查绝大部分成本花在识别「这 57 个提交的漂移」上。这个信息贡献者一条命令就能给出（`git merge-base --is-ancestor` / `git rev-list --count base..HEAD`），却要让 reviewer 从 API、reflog、文件差异里反推。同一份 PR 由作者 rebase 只要几分钟，由维护者补做要几个小时，而且必然有语义遗漏（本 PR 的 M1–M4 全是这样漏的）。

### 6.2 新增「平台守卫自检」：禁止未门控的 POSIX-only 断言

一个零依赖的离线脚本（`tests/test_platform_guards.py` 或 `electron/tests/platform-guard.js`），静态扫描 `electron/tests/*.js` 与 `main.js`，命中即失败：

- `\.mode\s*&\s*0o[0-7]+`（POSIX 权限位断言）且同文件没有 `process.platform` 门控；
- `process.execPath` 派生出的可写目录（macOS 上等于往 bundle 里写）；
- `\\\\\.\\pipe\\` 之类 Windows-only 路径出现在跨平台代码里。

**理由**：本仓库唯一验收机是 Windows，贡献者在 macOS。C1 这类缺陷的本质不是「写错了」，而是**「守卫本身在维护者机器上不可执行」**，它会直接把 L0 变成红/绿与平台相关的东西——那比没有守卫更糟，因为它训练人「忽略失败」。这类检查纯静态、秒级、不需要 macOS，正好补上仓库缺的那一环。

### 6.3 约定：所有 `process.platform` 分支必须落在可 `node` 直跑的纯函数里

把这条写进 `docs/AGENT_CHECKLIST.md` 第 3 节（API 接线纪律）旁边，并给出范式：

```text
main.js 只允许调用 platform-paths.js；
platform-paths.js 不 require electron，只用 node:path / node:fs；
每个导出函数都必须有对应的 node 直跑断言。
```

**理由**：`main.js` 依赖 `electron` 模块，离线跑不起来，所以平台逻辑只要写在 `main.js` 里就永远进不了 L0，只能靠真机。本 PR 的 `platform-paths.js` 是唯一让 macOS 逻辑在 Windows 上可被验证的写法（我实测它的 17 条断言在 Windows 上全绿）。固化这条约定，等于把「mac 行为」变成可离线回归的资产。

### 6.4 让 BUGS.md 登记变成有守卫的规则

AGENTS.md 规则 4（真机 bug 必须留守卫 + 登记 BUGS.md）目前没有任何自动校验，所以本次被跳过了。可加一个极简检查：若本次改动触及 `electron/main.js` / `app/*.py` 且提交信息含 `fix` / `修复` / `bug`，则 diff 必须同时触及 `docs/BUGS.md`，否则 CI/本地脚本失败。

**理由**：没有守卫的规则，会在「这次赶时间」的时候被跳过——而 bug 账本的价值恰恰来自连续性：同类问题第二次出现时，要能查到上次的守卫为什么没拦住。一条 20 行的脚本就能让规则从「倡议」变成「门禁」。

### 6.5 SMOKE 结果列只允许两种值，并明确「未触发 = 未验证」

在 `docs/SMOKE.md` 顶部加一行口径：结果列只写 `☑ 通过` 或 `☐ 未验证`；环境未触发（quarantine 未打、无第二实例、无真实服务器）一律算 `☐`，并在备注里写清「为什么没触发」。

**理由**：D3 就是这条缺失的后果——作者本意是诚实的（`SMOKE_RESULTS.md` 写明了没触发），但表格里的 ☑ 会被下一个人当成「已验证」。三层防线的全部价值建立在「绿就是真的绿」上，模糊的第三态（☑ 但没触发）比红更危险。

### 6.6 文档里的生成命令必须可一键复现

规定：README / HANDOFF 里出现的代码生成、图标生成、打包命令，必须是「复制 → 粘贴 → 成功」的整段脚本，散文步骤一律不接受；跨平台不可执行的（如 `iconutil`）要单独放 `scripts/` 并标注平台。

**理由**：D4 与「单一 artwork」的目标直接冲突。不可执行的生成流程 = 下一次一定有人手搓一套新的图标，而且没人能证明它和原稿同源。把生成脚本纳入仓库还有一个副作用：它让「资产从哪来」变成可 review 的事实，而不是二进制 blob。

### 6.7 契约测试命名与输出统一

`<name>-contract.js` + `<NAME>_CONTRACT: PASS`，并在 `npm test` 里保持固定顺序（host → platform → sidecar → workspace → packaging）。

**理由**：`npm test` 的「N/N」会写进 PR 正文和 CHANGELOG（本 PR 就写了「4/4（HOST / PLATFORM_PATHS / SIDECAR / PACKAGING）」）。命名一乱，这个数字就无法自证，reviewer 每次都要去数文件——B2 那种「少了一个契约」的错也就更容易漏。固定顺序 + 统一输出可以让「跑了几条」直接从日志尾部读出来。

---

## 7. 复现证据

PR 的 `platform-paths.js` 与其契约测试**在 Windows 上可以通过**（说明这个抽象本身是可移植的）：

```text
$ node .pr-review/electron/tests/platform-paths.test.js
PLATFORM_PATHS: PASS
```

PR 新增的启动器断言**在 Windows 上必定失败**：

```text
$ node -e "const fs=require('fs');console.log(fs.statSync('start-electron.cmd').mode & 0o111)"
0
# mode oct: 100666
```

（`start-electron.cmd` 只作样本；结论对任意普通文件成立，与文件内容无关。）
