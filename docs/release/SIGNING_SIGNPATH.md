# SignPath 代码签名接入（Windows）

项目选择 **SignPath Foundation**（开源项目免费代码签名）。
公开的 [Code signing policy](CODE_SIGNING_POLICY.md) 定义签名范围、角色、MFA、隐私和人工审批边界；本文只记录技术接入，不复制政策正文。

## 前提

- 仓库公开、许可证为 MIT（满足 OSS 申请条件）。
- 需要维护者本人用 GitHub 账号在 <https://signpath.org/> 提交项目申请并获批。
- 审批通过后，在 SignPath 控制台建立：
  - organization
  - project slug
  - signing policy slug
  - artifact configuration slug
- 生成 CI 用户 API token，写入 GitHub Actions Secrets（不要进仓库）。

参考：

- [SignPath Foundation](https://signpath.org/)
- [SignPath GitHub 文档](https://docs.signpath.io/trusted-build-systems/github)

## 本仓库的签名对象

| 产物 | 路径 |
|---|---|
| 主程序 | `electron/dist/win-unpacked/Serapi.exe` |
| NSIS Setup | `electron/dist/Serapi-Setup-X.Y.Z.exe` |

关键顺序：**先签 `Serapi.exe`，再打 NSIS 安装器**；安装器里的 exe 未签时，即使安装器签名也不会覆盖内部 exe 的信任状态。便携版则签完 exe 后再压缩。

## 需要的 GitHub Secrets

```text
SIGNPATH_API_TOKEN
SIGNPATH_ORGANIZATION_ID
SIGNPATH_PROJECT_SLUG
SIGNPATH_SIGNING_POLICY_SLUG
SIGNPATH_ARTIFACT_CONFIGURATION_SLUG  # 可选，默认 windows-exe
```

## 建议 CI 流程

1. `npm run build:sidecar`
2. `npm run dist:dir`
3. 上传 `dist/win-unpacked/Serapi.exe` 到 SignPath
4. 等待签名完成，下载签名后的 exe 覆盖原位置
5. `npm run dist:installer`（NSIS 会打包已签名 exe）
6. 上传安装器到 SignPath 再签一次
7. 生成 zip/release

SignPath 的 GitHub Action 参考：

```yaml
- uses: signpath/github-action-submit-signing-request@v2
  with:
    api-token: ${{ secrets.SIGNPATH_API_TOKEN }}
    organization-id: ${{ secrets.SIGNPATH_ORGANIZATION_ID }}
    project-slug: ${{ secrets.SIGNPATH_PROJECT_SLUG }}
    signing-policy-slug: ${{ secrets.SIGNPATH_SIGNING_POLICY_SLUG }}
    artifact-configuration-slug: windows-exe
    github-artifact-id: ${{ steps.upload.outputs.artifact-id }}
    wait-for-completion: true
    output-artifact-directory: signed
```

具体 action 版本/参数以 SignPath 审批后控制台给出的模板为准；不要在未获批时把 token 写进仓库。

## 当前状态

- 本地 NSIS 安装器已能生成（未签名）。
- 公开的 [Code signing policy](CODE_SIGNING_POLICY.md) 已落到 README 和本目录；角色按仓库 GitHub 权限组定义，每个 Release 必须人工批准。
- 本机签名流程尚不可执行：仍需要用户完成 SignPath 申请/授权；当前没有已确认的获批或签名回执。
- 应用不因签名流程缺失而无法运行；只影响 Windows 首次下载警告和发布可信度。
- 签名后 SmartScreen 口碑仍需累积，不能保证立刻无警告。

## 本机构建注意

本机 `TEMP` 不可写会让 NSIS 报 `Unable to create temporary file!`。构建安装器时：

```powershell
$env:TEMP = "C:\Users\Admin\Documents\GitHub\serapi\electron\build\tmp"
$env:TMP = $env:TEMP
npm run dist:installer
```
