# Serapi 2.3.4（预发布 / Prerelease）

Windows x64 **预发布**。channel=`prerelease`，不会自动更新现有稳定版用户。macOS 本轮暂停，不包含 macOS 包。

## 更新摘要

- **Tag 规则体系重构**：砍掉 `mq:rxt` 家族兜底规则，未配置 Tag 按 memoQ 原样显示（编号+键值）；规则分「全局自定义（出厂只播种 `mq:ch` 换行）+ 项目」两层，均持久化；点原文 Tag 未命中规则时按具体身份（内部名+显示内容）新增，命中则编辑原规则；新增规则可选保存到全局或本项目；规则字段按分类显隐（换行不再显示颜色/图标/字数等无关字段）；Tag 规则与字数限制分双 Tab。
- **写回不再被 Tag 阻塞（对齐 memoQ 语义）**：编号只表示「与前面是相同内容」，与数量无关；译文 Tag 比原文少、多或重复都只警告不阻塞写回；原文不存在的 Tag 写回不拦截，编辑器内不显示编号，QA 明确提示。
- **F9 修复**：已绑定原文 occurrence 的 Tag 不再因「原生编号尚未载入」无法插入。
- **Enter 修复**：真实输入路径下换行不再被浏览器默认接管，不再残留行内 `<br>`、光标漂移和写回 nodeType 失败。
- **emoji 写回修复**：译文中的 emoji 等非 BMP 字符不再导致整段写回 400。
- **Ctrl+A 全选删除**：全选后按 Backspace 真正清空整段（换行行一并删除），Ctrl+Z 一步恢复。
- **更新弹窗**：启动安装后不再被迟到的下载进度覆盖回退。

## 重点变化

### Tag 规则（E278）

- 规则匹配粒度从家族名细化到具体身份：带「显示内容条件」的规则只有内部名与显示内容同时命中才生效，避免一条规则误伤同家族其他 Tag。
- 旧 `serapi:tagRules` 首次启动自动迁移进全局层（幂等，可回滚）；「导入旧全局规则」入口移除。
- 项目层可覆盖或禁用全局规则，层来源在规则列表中可见。

### Tag 写回语义（E277）

- 写回绑定分三层：显式原生引用解析 → 种类级绑定（不占用原文 occurrence）→ 外来 Tag 按自身身份写回。
- 桥接层不再以「无法唯一对应原文 occurrence」拒绝弱编号/重复/陈旧 Tag；唯一硬拒绝只剩形不成服务端结构的 Token。
- 实时 QA 恢复：真实页面 lintEngine 不再 missing-lint。

### 编辑器（E276/E279）

- Enter/Backspace/Ctrl+A 拦截统一从 selection 回退解析当前行（contenteditable 在编辑器根，keydown 目标永远是根）。
- Ctrl+A 全选 + Backspace = 清空整段折叠为单一空行（Undo 可恢复）；部分选择仍保留行结构。
- 写回 symbol 按 UTF-16 码元编码，非 BMP 字符拆代理对。

## 已知限制

- 本版是 **prerelease，不是 latest**。P0 写回、确认、状态、Tag、权限和持久化真机矩阵仍有未覆盖项，`p0_latest_ready=false`。
- E275–E279 结果均为 dev 真机验证，不代表 Setup 安装包复核完成；direct:true 写回路径、长文档持久化、真实权限/失败路径仍未覆盖。
- 更新弹窗修复为合成响应验证，Setup 实际下载/安装/升级链路待真机。
- 默认自带几种换行 Tag 并按项目检测自动应用（用户预想）本轮不实现，推迟到编辑功能稳定之后。
- Windows Setup-only；macOS 暂停。

## 验证

```text
python tests/run_all.py --full  -> 135/135 passed
Electron contracts              -> 11/11 passed
python scripts/check_arch.py    -> PASS
release_channel.py              -> prerelease / make_latest=false
```
