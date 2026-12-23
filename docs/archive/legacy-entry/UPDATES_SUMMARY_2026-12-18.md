# 更新流程

> 历史摘要归档。现役更新策略唯一规范源：docs/release/UPDATE_POLICY.md。

## 目标

应用每次启动 2.5 秒后自动检查更新；发现新版本直接打开更新弹窗，弹窗展示 Release Notes 的“更新摘要”。

用户点击“下载并安装”后：

1. 每次检查优先读取 GitHub Releases Atom feed（无限流）；15 分钟缓存仅在 feed/API 都失败时兜底；
2. API 仅作为 feed 失败时的兜底；API 403 限流时记录 `retryAt`；
3. 选择 `Serapi-Setup-<version>.exe`；
3. 下载并显示进度；
4. 校验 GitHub Release 资产摘要 `sha256:<64 hex>`；
5. 校验通过后调用 NSIS 安装包 `/S` 静默安装，应用退出；
6. 校验失败、缺摘要或下载失败时**不执行安装包**，回退打开 Release 页面。

## 下载源

- 首选官方 GitHub Release 资产（零成本）；
- 直连失败后尝试可配置镜像：
  - `SERAPI_UPDATE_MIRRORS=https://mirror-a/,https://mirror-b/`
  - 未配置时尝试 `https://ghproxy.net/`、`https://gh-proxy.com/`；
- 镜像只改变下载 URL，最终文件仍按官方 Release 的 SHA256 校验；
- 不把安装包或校验值提交到仓库。

## 代理与限流

- 检查更新和下载都走 Electron `net` 会话，继承系统代理/VPN；不使用裸 Node `https` 绕过代理；
- GitHub 未认证 API 每小时 60 次，启动自动检查优先使用 Atom feed 和缓存，避免耗尽配额；
- API 403 时读取 `x-ratelimit-remaining` / `x-ratelimit-reset`，界面显示可重试时间。

## 限制

- 仅 Windows 自动安装；其他平台打开 Release 页面；
- 缺 GitHub 资产摘要时不自动安装；
- 第三方镜像是可选回退，不是官方分发；校验失败一律拒绝；
- 安装包静默参数依赖 electron-builder NSIS 生成物，需在真实 2.0.9 包上复测。
