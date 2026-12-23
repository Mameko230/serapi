# 第三方词典声明（Dictionaries）

> Setup 不再内置任何词典（此前的日中常用词库已移除）。全新安装时可选择 Tomoshi 全量日中词典；更新时仅在应用内更新页明确勾选才会安装，绝不强制。其他 StarDict 词典仍由用户自行安装。
>
> 用户词典目录：`%USERPROFILE%\.serapi\dictionaries\<词典名>\<词典名>.ifo`。

## 已移除：日中常用词库

此前随安装包分发的 Japanese-Chinese-thesaurus 简体中文常用词库已从仓库与安装包中彻底移除，不再随包安装，也不会自动加入词典配置。当前随包可选的词典只有 Tomoshi。

## 安装器可选：Tomoshi 全量日中词典（tomoshi）

- 来源：[Tomoshi Japanese Dictionary — Open Data Layer (2026-09-02)](https://doi.org/10.5281/zenodo.22672054)，Zenodo DOI `10.5281/zenodo.22672054`；上游导出 `exported_at=2026-09-09T18:02:26+0900`
- 作者 / 派生层：JMdict / KANJIDIC2 © EDRDG；中文释义等派生层 © Y1Z（Tomoshi）
- 许可：CC BY-SA 4.0（`entries`、`forms`、`zh_defs` 表）；完整逐表声明见 `LICENSE.md` 与 `NOTICE.md`
- 文件：`tomoshi.ifo` / `tomoshi.idx` / `tomoshi.dict.dz`（StarDict 3.0；217,538 词条、495,646 词形索引），来源与修改声明见 `installer-assets/tomoshi/README.md`
- 安装位置：全新安装的可选页勾选后复制到 `%USERPROFILE%\.serapi\dictionaries\tomoshi\`；本机已有该词典时不显示该页，不覆盖已有词典。更新时由应用内更新页的可选框（默认不勾选）决定；旧版/静默更新的 `/S` 不带 `/tomoshi`，不会安装 Tomoshi，也不会有任何强制安装。
- 修改声明：仅使用上述三表转换为 StarDict；词性标签转写为简短语法标签；未包含 Tomoshi 的其他表、例句、辨析卡片。派生数据继续适用 CC BY-SA 4.0。
- 品牌：Tomoshi 名称与标识不属 CC BY-SA 许可，仅用于说明数据来源，不代表 Serapi 获得其背书。

## 用户自行安装的 Wiktionary 词典（不内置）

以下三本 StarDict 不再随安装包分发；仍可自行放到 `%USERPROFILE%\.serapi\dictionaries\<词典名>\`。

## ウィクショナリー 日本語-日本語（ja-ja）

- 来源：Wiktionary（ウィクショナリー）StarDict 转换版
- 作者/构建者：xxyzz（`https://xxyzz.github.io/wiktionary_stardict/`）
- 快照：`2026-11-01`
- 许可：Creative Commons Attribution-ShareAlike 4.0 International
  （CC BY-SA 4.0，`https://creativecommons.org/licenses/by-sa/4.0/`）
- 文件：`ja-ja.ifo` / `ja-ja.idx` / `ja-ja.dict.dz` / `ja-ja.syn` / `ja-ja.css` / `res/`

## 維基詞典 日語-漢語（ja-zh）

- 来源：Wiktionary（ウィクショナリー）StarDict 转换版
- 作者/构建者：xxyzz（`https://xxyzz.github.io/wiktionary_stardict/`）
- 快照：`2026-11-01`
- 许可：Creative Commons Attribution-ShareAlike 4.0 International
  （CC BY-SA 4.0，`https://creativecommons.org/licenses/by-sa/4.0/`）
- 文件：`ja-zh.ifo` / `ja-zh.idx` / `ja-zh.dict.dz` / `ja-zh.syn` / `ja-zh.css` / `res/`

## ウィクショナリー 中国語-日本語（zh-ja）

- 来源：Wiktionary（ウィクショナリー）StarDict 转换版
- 作者/构建者：xxyzz（`https://xxyzz.github.io/wiktionary_stardict/`）
- 快照：`2026-11-01`
- 许可：Creative Commons Attribution-ShareAlike 4.0 International
  （CC BY-SA 4.0，`https://creativecommons.org/licenses/by-sa/4.0/`）
- 文件：`zh-ja.ifo` / `zh-ja.idx` / `zh-ja.dict.dz` / `zh-ja.syn` / `zh-ja.css` / `res/`

## 未内置

- Jitendex（`.mdx/.mdd`）未随 Serapi 打包；当前词典读取器不支持 MDict。
