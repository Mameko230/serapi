# ROADMAP

> 当前主线：Serapi 2.0.4（Electron + Python sidecar）。
> 待做需求池见 `docs/BACKLOG.md`；历史 1.x/PyQt 路线见 `docs/archive/1.x-pyqt/ROADMAP_1.x.md`。

## P0：发布前必须

- [ ] 按 `docs/SMOKE.md` 完成本次改动面的真机冒烟（用户自己的服务器即可，不共享访问）。
- [ ] 写回/确认/状态/换行 Tag/权限相关改动，必须通过 `docs/P0_GUARD_INDEX.md` 对应守卫。
- [ ] 桥接契约：合成/脱敏 HTML fixture + mock `__md.api` 覆盖新旧编辑器。
- [ ] 合规：`CONTRIBUTING.md` 红线、memoQ 服务条款确认、客户部署与安全说明。
- [ ] 跟踪修改、只读、锁定、缺 rowId 的写保护保持回归。

## P1：下一个稳定版前

- [ ] **i18n 骨架落地**：PR #6 先 rebase 到当前 main，确认“骨架先合、现有文案分批迁移、debt allowlist 只减不增”。
- [ ] 现有界面文案按域迁移：workspace 设置/编辑器/toast 先行，再迁 TM/TB、术语、语词检索。
- [ ] **新编辑器 Ctrl+E 术语添加浮层**：补齐当前只支持旧版的功能缺口。
- [ ] **长文档性能**：按 `docs/PERFORMANCE.md` 先测量再优化，覆盖 500/1000/2500 段、滚动、选段、保存延迟。
- [ ] 相似句/模板：从“已加载段”向明确的范围扩展前，先定义范围与性能预算；模板启发式需人工核对。
- [ ] `electron/page_rules.json` / 选择器规则包版本化、校验、回滚；不做无签名远程热更新。
- [ ] 继续拆 `electron/main.js`（窗口/菜单/Engine 生命周期）与 `bridge/`（写入、注释、段信息域）。
- [ ] 依赖策略：Electron/Chromium 兼容区间 + 上限，安全补丁更新流程。
- [ ] 安装包作为主入口；源码运行降级为开发者文档。
- [ ] “已知限制”拆成 issue / release gate，不再堆成 README 长句。

## P2：社区与体验

- [ ] macOS 签名/公证与 Gatekeeper 流程；真实登录、写回、菜单栏/托盘真机验证。
- [ ] GitHub topics：`memoq`、`cat-tool`、`translation`、`localization`。
- [ ] Discussions；英文摘要；Issue 模板。
- [ ] 文档与截图使用假数据。
- [ ] 现行入口由 `docs/README.md` 统一维护，归档文档不作为当前架构依据。

## 明确不做

- 不直连 memoQ 数据库。
- 不绕过认证或伪造服务端请求。
- 不自动上传项目内容 / 遥测。
- 不在未冒烟的情况下把结构操作 UI 推到 stable。
- PyQt6 / 1.x 已退役，当前主线只维护 Electron。
