# 更新检查与安装包下载策略

> 适用范围：`electron/main.js` 的 update checker / downloader、GitHub Release 资产、应用内更新弹窗。
>
> 关联：[RELEASE_CHECKLIST.md](../RELEASE_CHECKLIST.md)、[DEV_PITFALLS_AND_TASTE.md](../design/DEV_PITFALLS_AND_TASTE.md)。

---

## 1. 检查更新

### 1.1 首选 Atom

正常路径优先：

```text
https://github.com/Mameko230/serapi/releases.atom
```

原因：

- 不消耗 `api.github.com` 未认证配额；
- 足够拿到最新 tag、Release body 和 checksum；
- 对普通启动检查更稳。

### 1.2 API 只作为回退

只有以下情况才请求：

```text
https://api.github.com/repos/Mameko230/serapi/releases?per_page=20
```

- Atom 不可用；
- Atom 中的 Release body 缺少可校验的 `installer:` 行；
- 需要资产 digest 作为校验来源。

GitHub 未认证 API 约 **60 次/小时/IP**。不要因为方便就把每次检查都走 API。

### 1.3 缓存 / ETag

- 成功结果可短时缓存；
- 手动“检查更新”允许 force refresh；
- 缓存只能作为网络失败兜底，不能压住新版本；
- API 回退已使用 `If-None-Match` / `If-Modified-Since`，304 复用缓存 release；
- ETag / Last-Modified 随 `update-cache.json` 保存，Atom 成功时保留；
- 不在日志/界面输出 token、cookie 或真实账号信息。

### 1.4 版本比较

- tag 去掉前缀 `v` 后比较；
- 只接受正式 Release，不把 draft 当更新；
- 更新弹窗摘要从 Release body 的 `## 更新摘要` 提取；
- 没有可校验安装包时回退 Release 页面，不伪造下载按钮。

---

## 2. Release body 协议

GitHub Release body 由 `scripts/release_notes.py` 从 `docs/release-evidence.json` 与构建出的 Setup 生成，必须同时包含：

1. 人类可读的更新说明；
2. 机器可读的 checksum 行：

```text
installer: Serapi-Setup-x.y.z.exe  <bytes> bytes  SHA256 <64hex>
```

规则：

- 不手改生成的 Release body；要改摘要就改 `docs/release-evidence.json.notes` 后重跑生成器；紧急手改也**不得删除**该行；
- 写入必须使用 UTF-8；
- 不要用会改变编码的临时 PowerShell 文本管道；
- body 改乱码/丢行会让旧客户端显示“缺少可校验的安装包”；
- force push 同版本 tag 后，资产 hash 变化，必须同步 body 与 docs。

---

## 3. 下载安装包

### 3.1 下载源

顺序：

```text
直接 GitHub release asset
→ ghproxy.net 镜像
→ gh-proxy.com 镜像
```

镜像只影响**安装包下载**，不影响检查更新的 API 限流。

### 3.2 校验

- 下载前必须有 SHA256 digest；
- 下载完成后校验；
- 校验失败删除半截文件并换源；
- 没有 digest 不提供“直接安装”，回退 Release 页面。

### 3.3 断点续传

**当前未实现。**

现状：

- 没有 `Range` / `If-Range`；
- 连接中断会删除 `.part`；
- 换源/换目录从 0 开始重下。

如果后续实现，必须处理：

- `206 Partial Content` 追加；
- 服务器返回 `200` 时截断重下；
- `ETag` / `Last-Modified` 防止拼接不同版本；
- 完成后从最终文件重算 SHA256；
- 镜像不支持 Range 时安全回退；
- 中断后保留 `.part` 的策略与清理周期。

这是独立下载器任务，不要混入 Tag UI 改动。

---

## 4. 安全与隐私

- 只允许 `https:`；
- 只允许 GitHub release 资产域名（原始 URL 校验）；
- 不把更新 URL、token、cookie 写入日志；
- 不接受 release body 中任意 URL 直接执行；
- 安装包必须校验后启动；
- 不在没有用户操作时静默安装。

---

## 5. 发布后检查

- [ ] `installer:` 行存在且大小/SHA256 与实际资产一致；
- [ ] Release body 中文/英文无乱码；
- [ ] 只有 Setup 资产，无 portable/词典；
- [ ] 旧客户端可识别并校验；
- [ ] force tag 重发后新 hash 已同步；
- [ ] 手动检查更新立即显示检查中，不叠设置/更新两层弹窗。
